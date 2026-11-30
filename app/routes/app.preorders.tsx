import { useState } from "react";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { Form, useActionData, useLoaderData } from "@remix-run/react";
import {
  Page,
  Layout,
  Card,
  Text,
  BlockStack,
  InlineStack,
  Badge,
  Button,
  TextField,
  Checkbox,
  Banner,
  EmptyState,
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

/**
 * Pre-Order Manager — admin page.
 *
 * Metafield-first design (namespace "preorder", on the Product owner):
 *   preorder.enabled  (boolean)         — pre-order on/off for the product
 *   preorder.ship_date (date)           — expected ship date, e.g. 2026-12-20
 *   preorder.message   (single_line_text_field) — custom storefront message
 *
 * The theme app extension (extensions/preorder-badge) reads the same
 * metafields on the storefront, so there is no second source of truth.
 */

const PRODUCTS_QUERY = `#graphql
  query PreorderProducts($query: String) {
    products(first: 50, query: $query) {
      nodes {
        id
        title
        handle
        status
        totalInventory
        enabled: metafield(namespace: "preorder", key: "enabled") {
          id
          value
        }
        shipDate: metafield(namespace: "preorder", key: "ship_date") {
          id
          value
        }
        message: metafield(namespace: "preorder", key: "message") {
          id
          value
        }
      }
    }
  }
`;

const SET_METAFIELDS = `#graphql
  mutation PreorderSetMetafields($metafields: [MetafieldsSetInput!]!) {
    metafieldsSet(metafields: $metafields) {
      metafields {
        id
        namespace
        key
        value
      }
      userErrors {
        field
        message
        code
      }
    }
  }
`;

type ProductNode = {
  id: string;
  title: string;
  handle: string;
  status: string;
  totalInventory: number | null;
  enabled: { value: string } | null;
  shipDate: { value: string } | null;
  message: { value: string } | null;
};

export type PreorderProduct = {
  id: string;
  title: string;
  handle: string;
  status: string;
  totalInventory: number | null;
  enabled: boolean;
  shipDate: string;
  message: string;
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);

  // Search box: ?q= matches product titles (Shopify search syntax, e.g.
  // "hoodie" or "title:*hoodie*"). Empty = first 50 products. The list is
  // capped at 50 by the query, so searching is how merchants reach
  // products beyond the first page of a large catalogue.
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();

  const response = await admin.graphql(PRODUCTS_QUERY, {
    variables: { query: q || null },
  });
  const responseJson = await response.json();

  const nodes: ProductNode[] =
    responseJson.data?.products?.nodes ?? [];

  const products: PreorderProduct[] = nodes.map((node) => ({
    id: node.id,
    title: node.title,
    handle: node.handle,
    status: node.status,
    totalInventory: node.totalInventory,
    enabled: node.enabled?.value === "true",
    shipDate: node.shipDate?.value ?? "",
    message: node.message?.value ?? "",
  }));

  return json({ products, q, capped: products.length === 50 });
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const formData = await request.formData();

  const productId = String(formData.get("productId") ?? "");
  const enabled = formData.get("enabled") === "true";
  const shipDate = String(formData.get("shipDate") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();

  if (!productId.startsWith("gid://shopify/Product/")) {
    return json(
      { ok: false, errors: ["A valid product is required."] },
      { status: 400 },
    );
  }
  if (enabled && shipDate && Number.isNaN(Date.parse(shipDate))) {
    return json(
      { ok: false, errors: ["Expected ship date must be a valid date."] },
      { status: 400 },
    );
  }
  if (enabled && shipDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (Date.parse(shipDate) < today.getTime()) {
      return json(
        {
          ok: false,
          errors: ["Expected ship date cannot be in the past."],
        },
        { status: 400 },
      );
    }
  }

  const metafields = [
    {
      ownerId: productId,
      namespace: "preorder",
      key: "enabled",
      type: "boolean",
      value: enabled ? "true" : "false",
    },
    {
      ownerId: productId,
      namespace: "preorder",
      key: "ship_date",
      type: "date",
      value: shipDate || "1970-01-01",
    },
    {
      ownerId: productId,
      namespace: "preorder",
      key: "message",
      type: "single_line_text_field",
      value:
        message ||
        (enabled ? "Available for pre-order" : "Pre-order unavailable"),
    },
  ];

  // Note: metafieldsSet requires a value for every field in the batch.
  // When pre-order is off and no date/message was entered we still write
  // explicit placeholder values above so the storefront can rely on the
  // `enabled` flag alone.
  const response = await admin.graphql(SET_METAFIELDS, {
    variables: { metafields },
  });
  const responseJson = await response.json();

  const userErrors =
    responseJson.data?.metafieldsSet?.userErrors ?? [];
  if (userErrors.length > 0) {
    return json(
      {
        ok: false,
        errors: userErrors.map(
          (e: { message: string }) => e.message,
        ),
      },
      { status: 422 },
    );
  }

  // Optional local mirror for reporting (metafields stay the source of
  // truth). A mirror failure must never fail the merchant's save.
  try {
    await prisma.preorderSetting.upsert({
      where: {
        shop_productId: { shop: session.shop, productId },
      },
      create: {
        shop: session.shop,
        productId,
        enabled,
        shipDate: shipDate ? new Date(shipDate) : null,
        message: message || null,
      },
      update: {
        enabled,
        shipDate: shipDate ? new Date(shipDate) : null,
        message: message || null,
      },
    });
  } catch {
    // Intentionally ignored — see comment above.
  }

  return json({ ok: true, errors: [] as string[], productId });
};

function ProductPreorderForm({ product }: { product: PreorderProduct }) {
  const [enabled, setEnabled] = useState(product.enabled);
  const [shipDate, setShipDate] = useState(product.shipDate);
  const [message, setMessage] = useState(product.message);
  const outOfStock =
    product.totalInventory !== null && product.totalInventory <= 0;

  return (
    <Card>
      {/* Every field the action reads must carry a `name` — Polaris inputs
          without one update React state but are silently dropped from the
          form submission (this caused ship dates/messages to "not save"). */}
      <Form method="post">
        <input type="hidden" name="productId" value={product.id} />
        <input
          type="hidden"
          name="enabled"
          value={enabled ? "true" : "false"}
        />
        <BlockStack gap="300">
          <InlineStack align="space-between" blockAlign="center">
            <BlockStack gap="100">
              <Text as="h3" variant="headingMd">
                {product.title}
              </Text>
              <InlineStack gap="200">
                <Badge tone={product.status === "ACTIVE" ? "success" : undefined}>
                  {product.status}
                </Badge>
                <Badge tone={outOfStock ? "attention" : undefined}>
                  {`Inventory: ${product.totalInventory ?? "untracked"}`}
                </Badge>
                {enabled ? (
                  <Badge tone="info">Pre-order on</Badge>
                ) : (
                  <Badge>Pre-order off</Badge>
                )}
              </InlineStack>
            </BlockStack>
          </InlineStack>

          <Checkbox
            label="Enable pre-order for this product"
            helpText="Customers can buy this product before it is back in stock."
            checked={enabled}
            onChange={setEnabled}
          />
          <TextField
            label="Expected ship date"
            name="shipDate"
            type="date"
            value={shipDate}
            onChange={setShipDate}
            autoComplete="off"
            helpText="Shown on the product page, e.g. “Ships 20 Dec”."
          />
          <TextField
            label="Custom pre-order message"
            name="message"
            value={message}
            onChange={setMessage}
            autoComplete="off"
            placeholder="Available for pre-order — reserve yours today"
          />
          <InlineStack align="end">
            <Button submit variant="primary">
              Save pre-order settings
            </Button>
          </InlineStack>
        </BlockStack>
      </Form>
    </Card>
  );
}

export default function PreordersPage() {
  const { products, q, capped } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const [search, setSearch] = useState(q);

  return (
    <Page>
      <TitleBar title="Pre-orders" />
      <BlockStack gap="500">
        <Layout>
          <Layout.Section>
            <BlockStack gap="400">
              <Text as="h2" variant="headingLg">
                Pre-Order Manager
              </Text>
              <Text as="p" variant="bodyMd">
                Turn pre-order on or off per product, set the expected ship
                date, and add a custom message. Settings are saved in product
                metafields (namespace <code>preorder</code>) and shown on the
                storefront by the Pre-Order Badge theme extension.
              </Text>

              <Card>
                <Form method="get">
                  <InlineStack gap="300" blockAlign="end">
                    <div style={{ flexGrow: 1 }}>
                      <TextField
                        label="Search products"
                        name="q"
                        value={search}
                        onChange={setSearch}
                        autoComplete="off"
                        placeholder="Search by product title, e.g. hoodie"
                      />
                    </div>
                    <Button submit variant="primary">
                      Search
                    </Button>
                    {q ? (
                      <Button url="/app/preorders">Clear</Button>
                    ) : null}
                  </InlineStack>
                </Form>
              </Card>
              {capped ? (
                <Banner tone="info">
                  Showing the first 50 matching products — narrow your search
                  to find a specific product.
                </Banner>
              ) : null}

              {actionData?.ok ? (
                <Banner tone="success">Pre-order settings saved.</Banner>
              ) : null}
              {actionData && !actionData.ok ? (
                <Banner tone="critical">
                  {actionData.errors.join(" ")}
                </Banner>
              ) : null}

              {products.length === 0 ? (
                <Card>
                  <EmptyState
                    heading="No products yet"
                    image=""
                  >
                    <p>
                      Create a product in Shopify first, then come back here
                      to enable pre-order for it.
                    </p>
                  </EmptyState>
                </Card>
              ) : (
                products.map((product) => (
                  <ProductPreorderForm
                    key={product.id}
                    product={product as PreorderProduct}
                  />
                ))
              )}
            </BlockStack>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}

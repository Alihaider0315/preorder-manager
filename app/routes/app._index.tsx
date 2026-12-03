import type { LoaderFunctionArgs } from "@remix-run/node";
import { Link as RemixLink } from "@remix-run/react";
import {
  Page,
  Layout,
  Text,
  Card,
  BlockStack,
  List,
  Link,
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return null;
};

export default function Index() {
  return (
    <Page>
      <TitleBar title="Pre-Order Manager" />
      <BlockStack gap="500">
        <Layout>
          <Layout.Section>
            <Card>
              <BlockStack gap="300">
                <Text as="h2" variant="headingMd">
                  Sell it before it is back in stock
                </Text>
                <Text as="p" variant="bodyMd">
                  Pre-Order Manager lets you keep taking orders when a
                  product runs out. Enable pre-order per product, set the
                  expected ship date, and add a custom message — customers
                  see a clear “Pre-Order — ships …” badge on the product
                  page instead of a dead “Sold out” button.
                </Text>
                <Text as="p" variant="bodyMd">
                  Open{" "}
                  <RemixLink to="/app/preorders">Pre-orders</RemixLink> to
                  manage your products, then add the{" "}
                  <strong>Pre-Order Badge</strong> block to your product
                  template in the theme editor (Online Store → Themes →
                  Customize).
                </Text>
              </BlockStack>
            </Card>
          </Layout.Section>
          <Layout.Section variant="oneThird">
            <Card>
              <BlockStack gap="200">
                <Text as="h2" variant="headingMd">
                  How it works
                </Text>
                <List type="number">
                  <List.Item>
                    Toggle pre-order on for a product and set a ship date.
                  </List.Item>
                  <List.Item>
                    Settings save to product metafields (namespace{" "}
                    <code>preorder</code>) — no separate database to sync.
                  </List.Item>
                  <List.Item>
                    The theme extension badge reads those metafields and
                    updates the product page automatically.
                  </List.Item>
                </List>
                <Text as="p" variant="bodyMd">
                  <Link url="/app/preorders" removeUnderline>
                    Manage pre-orders →
                  </Link>
                </Text>
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}

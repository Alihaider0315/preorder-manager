import type { ActionFunctionArgs } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, topic } = await authenticate.webhook(request);

  console.log(`Received ${topic} webhook for ${shop}`);

  // GDPR shop/redact: sent 48 hours after a shop uninstalls the app.
  // Erase everything this app stored for the shop: its sessions and the
  // local mirror of its pre-order settings. (The source of truth —
  // product metafields — belongs to the shop's own Shopify data.)
  await db.session.deleteMany({ where: { shop } });
  await db.preorderSetting.deleteMany({ where: { shop } });

  return new Response();
};

import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { notifyCompliance } from "../tase.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, topic } = await authenticate.webhook(request);
  console.log(`Received ${topic} webhook for ${shop}`);
  await notifyCompliance("customers/data_request", shop);
  return new Response();
};

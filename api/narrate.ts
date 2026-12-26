import { handleNarrate, type ApiRequest, type ApiResponse } from "../server/handlers.js";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  await handleNarrate(req, res);
}

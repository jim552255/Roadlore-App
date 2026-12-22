import { handleSpeak, type ApiRequest, type ApiResponse } from "../server/handlers";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  await handleSpeak(req, res);
}

import { httpRouter } from "convex/server";
import {
  importReading,
  importReadingOptions,
} from "./domains/reading/import_http_interface";

const http = httpRouter();

http.route({ path: "/reading-import", method: "POST", handler: importReading });
http.route({ path: "/reading-import", method: "OPTIONS", handler: importReadingOptions });

export default http;

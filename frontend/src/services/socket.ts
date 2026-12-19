import io, { Socket } from "socket.io-client";

// Same origin as the page; the ingress routes /socket.io to the backend.
export const socket: Socket = io({ transports: ["websocket", "polling"] });

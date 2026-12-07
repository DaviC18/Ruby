import { z } from "zod";

/** Meta Cloud API limit for a text message body. */
export const MESSAGE_MAX_LENGTH = 4096;

// Mirrored in @ruby/db (schema/whatsapp.ts CHECK constraints); keep in sync.
export const MESSAGE_DIRECTIONS = ["inbound", "outbound"] as const;
export const MESSAGE_STATUSES = [
	"received",
	"pending",
	"sending",
	"sent",
	"delivered",
	"read",
	"failed",
	"unknown",
] as const;

export type MessageDirection = (typeof MESSAGE_DIRECTIONS)[number];
export type MessageStatus = (typeof MESSAGE_STATUSES)[number];

const metaId = z.string().regex(/^\d+$/);

/** `POST /v1/conversations/:id/reply` body. */
export const replyInput = z.object({
	body: z.string().trim().min(1).max(MESSAGE_MAX_LENGTH),
	idempotencyKey: z.uuid(),
});

export type ReplyInput = z.infer<typeof replyInput>;

/** Embedded Signup result sent by the panel to finish the connection. */
export const connectWhatsAppInput = z.object({
	code: z.string().min(1),
	wabaId: metaId,
	phoneNumberId: metaId,
	coexistence: z.boolean(),
});

export type ConnectWhatsAppInput = z.infer<typeof connectWhatsAppInput>;

/** Manual connection with a token issued outside Embedded Signup. */
export const manualConnectInput = z.object({
	wabaId: metaId,
	phoneNumberId: metaId,
	displayPhoneNumber: z.string().min(1),
	accessToken: z.string().min(1),
});

export type ManualConnectInput = z.infer<typeof manualConnectInput>;

/** WhatsApp connection as returned by the API; never exposes tokens. */
export const whatsappConnectionDto = z.discriminatedUnion("status", [
	z.object({
		status: z.literal("connected"),
		displayPhoneNumber: z.string(),
		verifiedName: z.string().nullable(),
		coexistence: z.boolean(),
	}),
	z.object({ status: z.literal("disconnected") }),
]);

export type WhatsappConnectionDto = z.infer<typeof whatsappConnectionDto>;

/** Contact as returned by the API. `displayName` is `name ?? profileName ?? phone`. */
export const contactDto = z.object({
	id: z.string(),
	phone: z.string(),
	displayName: z.string(),
	optedOut: z.boolean(),
});

export type ContactDto = z.infer<typeof contactDto>;

/** Message as returned by the API; `createdAt` is an ISO string. */
export const messageDto = z.object({
	id: z.string(),
	direction: z.enum(MESSAGE_DIRECTIONS),
	type: z.string(),
	body: z.string().nullable(),
	status: z.enum(MESSAGE_STATUSES),
	createdAt: z.iso.datetime({ offset: true }),
});

export type MessageDto = z.infer<typeof messageDto>;

/** Conversation list item; the API computes `windowOpen`. */
export const conversationSummaryDto = z.object({
	id: z.string(),
	contact: contactDto,
	lastMessage: messageDto.nullable(),
	lastInboundAt: z.iso.datetime({ offset: true }).nullable(),
	windowOpen: z.boolean(),
});

export type ConversationSummaryDto = z.infer<typeof conversationSummaryDto>;

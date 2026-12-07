import { describe, expect, test } from "vitest";
import {
	connectWhatsAppInput,
	MESSAGE_MAX_LENGTH,
	messageDto,
	replyInput,
	whatsappConnectionDto,
} from "./whatsapp";

const KEY = "6f1c2c1e-3b8a-4c39-9d0e-2a4b5c6d7e8f";

describe("replyInput", () => {
	test("aceita corpo válido e remove espaços das pontas", () =>
		expect(replyInput.parse({ body: "  Oi!  ", idempotencyKey: KEY })).toEqual({
			body: "Oi!",
			idempotencyKey: KEY,
		}));

	test("rejeita corpo só com espaços", () =>
		expect(
			replyInput.safeParse({ body: "   ", idempotencyKey: KEY }).success,
		).toBe(false));

	test("rejeita corpo com 4097 caracteres", () =>
		expect(
			replyInput.safeParse({
				body: "a".repeat(MESSAGE_MAX_LENGTH + 1),
				idempotencyKey: KEY,
			}).success,
		).toBe(false));

	test("aceita corpo com 4096 caracteres", () =>
		expect(
			replyInput.safeParse({
				body: "a".repeat(MESSAGE_MAX_LENGTH),
				idempotencyKey: KEY,
			}).success,
		).toBe(true));
});

describe("connectWhatsAppInput", () => {
	const valid = {
		code: "abc",
		wabaId: "100200300",
		phoneNumberId: "400500600",
		coexistence: false,
	};

	test("aceita ids numéricos", () =>
		expect(connectWhatsAppInput.safeParse(valid).success).toBe(true));

	test("rejeita phoneNumberId com letras", () =>
		expect(
			connectWhatsAppInput.safeParse({ ...valid, phoneNumberId: "40a500600" })
				.success,
		).toBe(false));
});

describe("whatsappConnectionDto", () => {
	test("remove o token e o PIN cifrados da resposta", () =>
		expect(
			whatsappConnectionDto.parse({
				status: "connected",
				displayPhoneNumber: "+55 11 99999-0000",
				verifiedName: null,
				coexistence: true,
				accessTokenEnc: "secret",
				registrationPinEnc: "secret",
			}),
		).toEqual({
			status: "connected",
			displayPhoneNumber: "+55 11 99999-0000",
			verifiedName: null,
			coexistence: true,
		}));

	test("desconectado não carrega dados do número", () =>
		expect(
			whatsappConnectionDto.parse({
				status: "disconnected",
				displayPhoneNumber: "+55 11 99999-0000",
			}),
		).toEqual({ status: "disconnected" }));
});

describe("messageDto", () => {
	test("aceita createdAt de Date.toISOString()", () =>
		expect(
			messageDto.safeParse({
				id: "m",
				direction: "inbound",
				type: "text",
				body: "Oi",
				status: "received",
				createdAt: new Date().toISOString(),
			}).success,
		).toBe(true));

	test("rejeita status desconhecido", () =>
		expect(
			messageDto.safeParse({
				id: "m",
				direction: "inbound",
				type: "text",
				body: null,
				status: "lost",
				createdAt: new Date().toISOString(),
			}).success,
		).toBe(false));
});

import { defineRelations } from "drizzle-orm";
import { account, session, user, verification } from "./auth";
import { businessHours, membership, service } from "./business";
import { tenant } from "./tenant";
import { contact, conversation, message, whatsappConnection } from "./whatsapp";

// Drizzle 1.0: every relation is declared here. `relations()` no longer exists.
export const relations = defineRelations(
	{
		user,
		session,
		account,
		verification,
		tenant,
		membership,
		businessHours,
		service,
		whatsappConnection,
		contact,
		conversation,
		message,
	},
	(r) => ({
		user: {
			sessions: r.many.session(),
			accounts: r.many.account(),
			memberships: r.many.membership(),
		},
		session: {
			user: r.one.user({ from: r.session.userId, to: r.user.id }),
		},
		account: {
			user: r.one.user({ from: r.account.userId, to: r.user.id }),
		},
		tenant: {
			memberships: r.many.membership(),
			businessHours: r.many.businessHours(),
			services: r.many.service(),
			whatsappConnections: r.many.whatsappConnection(),
			contacts: r.many.contact(),
			conversations: r.many.conversation(),
			messages: r.many.message(),
		},
		membership: {
			tenant: r.one.tenant({ from: r.membership.tenantId, to: r.tenant.id }),
			user: r.one.user({ from: r.membership.userId, to: r.user.id }),
		},
		businessHours: {
			tenant: r.one.tenant({
				from: r.businessHours.tenantId,
				to: r.tenant.id,
			}),
		},
		service: {
			tenant: r.one.tenant({ from: r.service.tenantId, to: r.tenant.id }),
		},
		whatsappConnection: {
			tenant: r.one.tenant({
				from: r.whatsappConnection.tenantId,
				to: r.tenant.id,
			}),
		},
		contact: {
			tenant: r.one.tenant({ from: r.contact.tenantId, to: r.tenant.id }),
			conversations: r.many.conversation(),
		},
		conversation: {
			tenant: r.one.tenant({
				from: r.conversation.tenantId,
				to: r.tenant.id,
			}),
			contact: r.one.contact({
				from: r.conversation.contactId,
				to: r.contact.id,
			}),
			messages: r.many.message(),
		},
		message: {
			tenant: r.one.tenant({ from: r.message.tenantId, to: r.tenant.id }),
			conversation: r.one.conversation({
				from: r.message.conversationId,
				to: r.conversation.id,
			}),
			sentBy: r.one.user({ from: r.message.sentByUserId, to: r.user.id }),
		},
	}),
);

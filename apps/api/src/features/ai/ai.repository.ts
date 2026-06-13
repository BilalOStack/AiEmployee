import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { COLLECTIONS, SUBCOLLECTIONS, type AiConversationDoc, type AiMessageDoc } from '@worksphere/shared';
import { firestore } from '../../config/firebase.js';
import { BaseRepository } from '../../repositories/baseRepository.js';

export class ConversationRepository extends BaseRepository<AiConversationDoc> {
  constructor() { super(COLLECTIONS.AI_CONVERSATIONS); }

  async listForUser(userId: string): Promise<AiConversationDoc[]> {
    return this.runQuery(
      this.collection.where('userId', '==', userId).orderBy('lastMessageAt', 'desc').limit(50),
    );
  }
}

function serializeMsg(id: string, data: FirebaseFirestore.DocumentData): AiMessageDoc {
  const createdAt = data['createdAt'] instanceof Timestamp
    ? data['createdAt'].toDate().toISOString()
    : (data['createdAt'] as string) ?? new Date().toISOString();
  return { ...(data as Omit<AiMessageDoc, 'id' | 'createdAt' | 'updatedAt'>), id, createdAt, updatedAt: createdAt } as AiMessageDoc;
}

export class MessageRepository {
  private messages(convId: string) {
    return firestore
      .collection(COLLECTIONS.AI_CONVERSATIONS)
      .doc(convId)
      .collection(SUBCOLLECTIONS.AI_MESSAGES);
  }

  async listChronological(conversationId: string, limit = 40): Promise<AiMessageDoc[]> {
    const snap = await this.messages(conversationId)
      .orderBy('createdAt', 'asc')
      .limitToLast(limit)
      .get();
    return snap.docs.map((d) => serializeMsg(d.id, d.data()));
  }

  async add(conversationId: string, msg: Omit<AiMessageDoc, 'id' | 'createdAt' | 'updatedAt'>): Promise<AiMessageDoc> {
    const ref = this.messages(conversationId).doc();
    await ref.set({ ...msg, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    const snap = await ref.get();
    return serializeMsg(snap.id, snap.data()!);
  }

  async deleteAll(conversationId: string): Promise<void> {
    const snap = await this.messages(conversationId).get();
    const BATCH = 400;
    for (let i = 0; i < snap.docs.length; i += BATCH) {
      const batch = firestore.batch();
      snap.docs.slice(i, i + BATCH).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }
}

export const conversationRepository = new ConversationRepository();
export const messageRepository = new MessageRepository();

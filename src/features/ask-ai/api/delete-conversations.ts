export async function deleteConversations(
  conversationIds: string[]
): Promise<void> {
  if (conversationIds.length === 0) return;
  const response = await fetch('/api/ask/conversations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ conversationIds }),
  });
  if (!response.ok) throw new Error('Could not delete conversations');
}

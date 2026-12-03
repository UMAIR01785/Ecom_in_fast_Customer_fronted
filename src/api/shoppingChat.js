import api, { postEventStream } from "./client"

export async function sendShoppingChatMessage(
  message,
  conversationId = null,
  onToken
) {
  const payload = { message }
  if (conversationId != null) payload.conversation_id = conversationId
  return postEventStream("/shopping-chat/messages", payload, onToken)
}

export async function checkoutShoppingChat(orderAddress, paymentMethod, confirmed = true) {
  const res = await api.post("/shopping-chat/checkout", {
    confirmed,
    checkout: {
      order_address: orderAddress,
      payment_method: paymentMethod,
    },
  })
  return res.data
}

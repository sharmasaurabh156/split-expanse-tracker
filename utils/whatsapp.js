// utils/whatsapp.js
const axios = require('axios');

// Function to generate WhatsApp message for settlement
function generateSettlementMessage(debtor, creditor, amount, description) {
  const message = `Hi ${debtor}, I'd like to settle the amount of Rs. ${amount} for "${description}". Please confirm.`;
  return encodeURIComponent(message);
}

// Function to generate WhatsApp share URL
function generateWhatsAppUrl(phoneNumber, message) {
  return `https://wa.me/${phoneNumber}?text=${message}`;
}

// In a real implementation, you would integrate with WhatsApp Business API
// For this project, we'll use the direct WhatsApp URL approach

module.exports = {
  generateSettlementMessage,
  generateWhatsAppUrl
};
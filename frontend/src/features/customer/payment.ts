import { api } from '../../api';
import { inr } from '../../lib/format';
import { openRazorpay } from '../../lib/razorpay';

/**
 * Collect online payment for an order that is in `payment_pending`.
 * Server creates the Razorpay order from DB totals; signature is verified server-side.
 * If the server has no Razorpay keys configured it returns demo=true and a confirm() dialog simulates the gateway.
 */
export async function payForOrder(orderId: string): Promise<void> {
  const start = await api.startOnlinePayment(orderId);
  if (start.demo) {
    const ok = window.confirm(`DEMO PAYMENT\n\nRazorpay would open here for ${inr(start.amount / 100)}.\n\nOK = simulate successful payment\nCancel = simulate closing the payment window`);
    if (!ok) throw new Error('Payment cancelled');
    await api.verifyOnlinePayment({ razorpay_order_id: start.razorpay_order_id, razorpay_payment_id: 'pay_demo_' + Date.now(), razorpay_signature: 'demo' });
    return;
  }
  const res = await openRazorpay(start);
  await api.verifyOnlinePayment(res);
}

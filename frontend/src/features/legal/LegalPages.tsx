// Placeholder policy pages (Razorpay requires Terms, Privacy, Refund/Cancellation and Contact pages
// to be live on your website before activating your account). Have them reviewed before going live.
import { useEffect, type ReactNode } from 'react';
import { useCatalog } from '../../context/CatalogContext';

function Page({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => { document.title = `${title} · VV Foods`; }, [title]);
  return (
    <article className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-display text-3xl font-extrabold text-ink">{title}</h1>
      <p className="mt-1 text-xs text-gray-500">Last updated: {new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'long' })}</p>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-gray-700 [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-gray-900 [&_li]:ml-5 [&_li]:list-disc">{children}</div>
    </article>
  );
}

function useBiz() {
  const { settings } = useCatalog();
  return {
    name: settings?.restaurant_name ?? 'VV Foods',
    address: settings?.address ?? 'Hyderabad, Telangana, India',
    phone: settings?.phone ?? '',
    email: settings?.email ?? '',
    fssai: settings?.fssai_no ?? '',
    gstin: settings?.gstin ?? '',
  };
}

export function TermsPage() {
  const b = useBiz();
  return (
    <Page title="Terms & Conditions">
      <p>These terms govern your use of the {b.name} website and app and any order you place with us. By placing an order you agree to them.</p>
      <h2>Orders</h2>
      <ul>
        <li>All orders are subject to acceptance by the restaurant and to availability of items.</li>
        <li>We deliver only within our delivery radius shown at checkout. Delivery times are estimates.</li>
        <li>Prices are in Indian Rupees (INR) and include the charges shown in the bill (packaging, delivery fee and GST).</li>
        <li>Please provide an accurate address and reachable phone number. The delivery OTP must be shared only on receipt of your order.</li>
      </ul>
      <h2>Payments</h2>
      <p>Online payments are processed securely by Razorpay. We do not store your card or UPI details. Cash on delivery may be paid in cash or by UPI to our delivery partner.</p>
      <h2>Food safety &amp; allergens</h2>
      <p>Our food is prepared in a kitchen that handles nuts, dairy, gluten, eggs, meat and seafood. Please contact us before ordering if you have allergies.</p>
      <h2>Liability</h2>
      <p>Our liability for any order is limited to the amount paid for that order.</p>
      <h2>Governing law</h2>
      <p>These terms are governed by the laws of India, with courts at Hyderabad, Telangana having jurisdiction.</p>
      <p>{b.name} · {b.address}{b.fssai && ` · FSSAI: ${b.fssai}`}{b.gstin && ` · GSTIN: ${b.gstin}`}</p>
    </Page>
  );
}

export function PrivacyPage() {
  const b = useBiz();
  return (
    <Page title="Privacy Policy">
      <p>{b.name} respects your privacy. This policy explains what we collect and why.</p>
      <h2>What we collect</h2>
      <ul>
        <li>Name, phone number and email to create your account and contact you about orders.</li>
        <li>Delivery addresses and map location to deliver your food and check our delivery area.</li>
        <li>Order history to show your past orders and support reorders.</li>
        <li>Payment status from Razorpay (we never see or store full card / UPI credentials).</li>
        <li>Our delivery partners share their live location only while delivering your order.</li>
      </ul>
      <h2>How we use it</h2>
      <p>Only to process and deliver orders, provide support, prevent fraud and meet legal/tax requirements. We do not sell your data.</p>
      <h2>Sharing</h2>
      <p>With our delivery partner (your name, phone and address for your order), our payment processor (Razorpay), and our hosting provider, solely to run the service.</p>
      <h2>Your choices</h2>
      <p>You can update your profile and delete saved addresses at any time. To delete your account, email {b.email || 'us'}.</p>
      <h2>Contact</h2>
      <p>Grievance officer: {b.name}, {b.address}{b.email && `, ${b.email}`}{b.phone && `, ${b.phone}`}.</p>
    </Page>
  );
}

export function RefundPage() {
  const b = useBiz();
  return (
    <Page title="Refund & Cancellation Policy">
      <h2>Cancelling an order</h2>
      <ul>
        <li>You can cancel free of charge from the order page until the restaurant accepts your order.</li>
        <li>Once the kitchen starts preparing, orders cannot be cancelled online. Please call us at {b.phone || 'the restaurant'} and we will help where possible.</li>
      </ul>
      <h2>Orders cancelled or rejected by us</h2>
      <p>If we cannot fulfil your order (item unavailable, outside delivery area, kitchen closed), it will be cancelled and any online payment refunded in full.</p>
      <h2>Refunds</h2>
      <ul>
        <li>Refunds for online payments are made to the original payment method via Razorpay within 5–7 working days.</li>
        <li>For missing, wrong or quality issues, contact us within 2 hours of delivery with your order number and photos. Eligible issues are refunded partially or fully.</li>
        <li>Cash-on-delivery orders that qualify for a refund are refunded by UPI/bank transfer.</li>
      </ul>
    </Page>
  );
}

export function ContactPage() {
  const b = useBiz();
  return (
    <Page title="Contact Us">
      <p>We'd love to hear from you — for order help, bulk / party orders or feedback.</p>
      <ul>
        <li><b>Business name:</b> {b.name}</li>
        <li><b>Address:</b> {b.address}</li>
        {b.phone && <li><b>Phone:</b> <a className="text-brand-700 underline" href={`tel:${b.phone.replace(/\s/g, '')}`}>{b.phone}</a></li>}
        {b.email && <li><b>Email:</b> <a className="text-brand-700 underline" href={`mailto:${b.email}`}>{b.email}</a></li>}
        {b.fssai && <li><b>FSSAI licence:</b> {b.fssai}</li>}
        {b.gstin && <li><b>GSTIN:</b> {b.gstin}</li>}
      </ul>
      <p>Support hours: during restaurant opening hours, 7 days a week.</p>
    </Page>
  );
}

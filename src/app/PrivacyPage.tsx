export function PrivacyPage() {
  return (
    <div className="px-4 py-6 prose prose-sm max-w-none">
      <h1 className="text-2xl font-semibold text-primary">Privacy Policy</h1>
      <p className="text-sm text-muted-foreground">Last updated: June 2026</p>

      <section className="mt-6 space-y-4 text-sm">
        <h2 className="font-medium">Overview</h2>
        <p>
          PrayTogether (&quot;we&quot;) helps Catholics and Christians connect for communal prayer. We respect your
          privacy and handle personal data in accordance with applicable laws, including India&apos;s Digital Personal
          Data Protection Act (DPDP).
        </p>

        <h2 className="font-medium">Data we collect</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Account information: email, phone (optional), display name, parish (optional)</li>
          <li>Group membership and prayer session participation</li>
          <li>Prayer intentions (anonymous intentions do not reveal your identity to other members)</li>
          <li>Notification preferences and push subscription tokens</li>
        </ul>

        <h2 className="font-medium">How we use data</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>To connect you with prayer groups and sessions</li>
          <li>To send session reminders and daily Rosary prompts you opt into</li>
          <li>To maintain community safety through reporting and moderation</li>
        </ul>

        <h2 className="font-medium">Data sharing</h2>
        <p>
          We do not sell your data. We use Supabase for authentication and database hosting, LiveKit for live audio
          rooms, and Cloudflare for app delivery. These processors handle data only as needed to provide the service.
        </p>

        <h2 className="font-medium">Your rights</h2>
        <p>
          You may request access, correction, or deletion of your account data by contacting us. You can delete prayer
          intentions you posted and leave groups at any time.
        </p>

        <h2 className="font-medium">Contact</h2>
        <p>For privacy inquiries: privacy@praytogether.app</p>
      </section>
    </div>
  )
}

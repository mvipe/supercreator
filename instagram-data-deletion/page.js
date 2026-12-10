import LegalLayout from "@/components/LegalLayout";

export const metadata = { title: "Instagram data deletion — SuperCreators" };

export default function DataDeletion({ searchParams }) {
  const code = String(searchParams?.code || "").replace(/[^A-Z0-9-]/gi, "").slice(0, 32);
  return (
    <LegalLayout title="Instagram data deletion" updated="December 2026">
      {code ? (
        <>
          <p><b>Your request has been completed.</b> Confirmation code: <code>{code}</code></p>
          <p>We deleted the Instagram access token and profile details (username, name, picture, follower count) that SuperCreators stored for your account. AutoDM can no longer read comments or send messages for it.</p>
        </>
      ) : (
        <>
          <p>SuperCreators stores only what AutoDM needs: your Instagram account id, username, profile picture, follower count, the access token Instagram issues when you connect, and a log of the comments that triggered an automation.</p>
          <p><b>To delete this data</b>, do any one of these:</p>
          <ul>
            <li>In SuperCreators, open <b>Dashboard → AutoDM</b> and click <b>Disconnect</b>.</li>
            <li>In Instagram, go to <b>Settings → Website permissions → Apps and websites</b>, remove SuperCreators and tap <b>Send request</b> to delete your data.</li>
            <li>Email us from the <a href="/contact">Contact page</a> with your Instagram username.</li>
          </ul>
          <p>Deletion is completed within 7 days.</p>
        </>
      )}
    </LegalLayout>
  );
}

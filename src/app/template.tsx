/** Re-mounted on every navigation: gives page changes a soft, app-like fade-in. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="zuhi-page-in flex flex-col flex-1 min-h-0">{children}</div>;
}

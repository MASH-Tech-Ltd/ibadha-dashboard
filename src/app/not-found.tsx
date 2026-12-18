import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f6f8f7] p-6">
      <div className="text-center space-y-4 max-w-md">
        <h1 className="text-6xl font-extrabold text-emerald-900">404</h1>
        <p className="text-slate-600 text-sm">
          The admin page you are looking for does not exist.
        </p>
        <Link
          href="/dashboard"
          className="inline-block px-5 py-2.5 rounded-xl bg-emerald-800 text-white text-sm font-semibold hover:bg-emerald-900 transition"
        >
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}

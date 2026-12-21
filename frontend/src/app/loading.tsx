export default function Loading() {
  return (
    <main className="workspace">
      <div
        className="skeleton"
        aria-busy="true"
        role="status"
        style={{ minHeight: 200, display: "flex", flexDirection: "column", gap: 12 }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icon.svg"
          alt=""
          width={52}
          height={52}
          style={{ borderRadius: 14, boxShadow: "0 8px 22px rgba(9,69,43,0.16)" }}
        />
        <span>Loading… / లోడ్ అవుతోంది</span>
      </div>
    </main>
  );
}

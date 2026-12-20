import { Brain } from "lucide-react";

function getFirstName(user) {
  const firstName = user?.given_name || user?.name?.trim().split(/\s+/)[0] || user?.nickname;
  return typeof firstName === "string" && firstName.trim() ? firstName.trim() : null;
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) {
    return "Good morning";
  }
  if (hour < 17) {
    return "Good afternoon";
  }
  return "Good evening";
}

function Dashboard({ user }) {
  const firstName = getFirstName(user);

  return (
    <section aria-labelledby="dashboard-heading">
      <p className="text-sm font-medium text-primary">Your personal workspace</p>
      <h2
        className="mt-2 break-words text-3xl font-bold tracking-tight text-heading sm:text-4xl"
        id="dashboard-heading"
      >
        {firstName ? `${getGreeting()}, ${firstName}` : "Welcome to your Second Brain"}
      </h2>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-muted sm:text-base">
        A thoughtful home for the notes, links and ideas you want to find again.
      </p>

      <div className="mt-10 rounded-2xl border border-border bg-surface px-6 py-12 sm:px-10 sm:py-16">
        <div className="mx-auto max-w-lg text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Brain size={25} aria-hidden="true" />
          </span>
          <h3 className="mt-5 text-lg font-semibold text-heading">Your workspace is ready</h3>
          <p className="mt-2 text-sm leading-6 text-muted">
            Your personal library brings everything you want to remember together. This dashboard is
            ready to grow with your collection.
          </p>
        </div>
      </div>
    </section>
  );
}

export default Dashboard;

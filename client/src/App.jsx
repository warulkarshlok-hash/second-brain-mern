import { Brain } from "lucide-react";

function App() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <section className="flex flex-col items-center text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-primary shadow-lg shadow-primary/20">
          <Brain size={42} className="text-white" />
        </div>

        <h1 className="mt-6 text-4xl font-bold tracking-tight text-heading sm:text-5xl">
          Second <span className="text-primary">Brain</span>
        </h1>

        <p className="mt-4 text-base text-muted sm:text-lg">
          Capture today. Find it when you need it.
        </p>
      </section>
    </main>
  );
}

export default App;

import Brand from "./Brand.jsx";

function LoadingScreen({ message }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <Brand />
      <p className="mt-6 text-sm text-muted" role="status">
        {message}
      </p>
    </main>
  );
}

export default LoadingScreen;

const libraryDescriptions = {
  "/resources": "all your saved resources",
  "/inbox": "resources waiting for you",
  "/favourites": "the resources you have marked as favourites",
  "/notes": "your personal notes",
  "/bookmarks": "your saved bookmarks",
  "/articles": "your saved articles",
  "/youtube": "your saved YouTube videos",
};

function LibraryPage({ path }) {
  const description = libraryDescriptions[path] || "this view";
  const heading = {
    "/resources": "All Resources",
    "/inbox": "Inbox",
    "/favourites": "Favourites",
    "/notes": "Notes",
    "/bookmarks": "Bookmarks",
    "/articles": "Articles",
    "/youtube": "YouTube",
  }[path];

  return (
    <section aria-labelledby="library-heading">
      <p className="text-sm font-medium text-primary">Your library</p>
      <h2
        className="mt-2 text-3xl font-bold tracking-tight text-heading sm:text-4xl"
        id="library-heading"
      >
        {heading}
      </h2>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-muted sm:text-base">
        A focused place for {description}. Resource data has not been loaded in this view yet.
      </p>
    </section>
  );
}

export default LibraryPage;

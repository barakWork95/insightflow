export default process.env.STATIC_EXPORT === "1" ? {output:"export", trailingSlash:true} : {
  devIndicators: false,
  async rewrites() {
    return [
      { source: "/api/plan", destination: "http://127.0.0.1:8000/api/plan" },
      { source: "/api/confirm", destination: "http://127.0.0.1:8000/api/confirm" },
      {
        source: "/api/analyze",
        destination: "http://127.0.0.1:8000/api/analyze",
      },
    ];
  },
};

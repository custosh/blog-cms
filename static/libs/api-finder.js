export async function get_link(apiObj, result) {
  const apiCandidates = [
    "https://api.example.com",
    "http://localhost:8000"
  ];

  for (const baseUrl of apiCandidates) {
    try {
      // translated: translated translated translated API
      const baseCheck = await fetch(`${baseUrl}/ping`, { method: "GET" });
      if (!baseCheck.ok) {
        result.text = `Ping failed at ${baseUrl}`;
        continue;
      }

      // translated translated translated /api/settings/get-api
      const res = await fetch(`${baseUrl}/api/settings/get-api`);
      if (!res.ok) {
        result.text = `Failed to get API route at ${baseUrl}/api/settings/get-api`;
        continue;
      }

      const data = await res.json();
      const route = data.route || data.api || null;

      if (!route) {
        result.text = `No valid route found in response from ${baseUrl}/api/settings/get-api`;
        continue;
      }

      // translated translated translated
      const finalCheck = await fetch(`${route}`);
      if (!finalCheck.ok) {
        result.text = `Route check failed at ${route}`;
        continue;
      }

      // translated translated translated:
      apiObj.value = `${route}`;
      result.text = `API working: ${apiObj.value}`;
      alert(result.text);
      return;
    } catch (err) {
      // translated translated, translated translated
      result.text = `Error checking API: ${err.message}`;
      continue;
    }
  }

  // translated translated API translated translated
  apiObj.value = null;
  result.text = "No working API found.";
}



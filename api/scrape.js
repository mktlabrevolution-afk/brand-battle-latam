/**
 * Server-side scraper for Brand Battle.
 * Runs on Vercel to bypass CORS and 403 Forbidden blocks.
 */
export default async function handler(req, res) {
  const { url } = req.query;

  if (!url) {
    return res.status(400).json({ error: "No URL provided" });
  }

  const targetUrl = decodeURIComponent(url);

  try {
    console.log(`Scraping via server-side proxy: ${targetUrl}`);
    
    // Using global fetch (available in Node.js 18+)
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/110.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8,en-US;q=0.7',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      }
    });

    if (!response.ok) {
      return res.status(response.status).json({ 
        error: `El servidor de la web respondió con status ${response.status}`,
        details: response.statusText 
      });
    }

    const html = await response.text();
    
    // Set CORS headers just in case (though Vercel handles this for same-origin)
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    
    return res.status(200).send(html);
  } catch (error) {
    console.error('Server-side Scrape Error:', error);
    return res.status(500).json({ error: "Error interno del servidor al raspar la web", details: error.message });
  }
}

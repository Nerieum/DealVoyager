import { load } from 'cheerio';
import { PDFParse } from 'pdf-parse';

const BROWSER_HEADERS = {
    'accept-language': 'fr-FR,fr;q=0.9',
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
};
const MAX_REDIRECTS = 5;

/**
 * Télécharge une page ou un PDF. Les redirections sont suivies à la main pour
 * renvoyer les cookies reçus : sans eux, un panier s'ouvre vide.
 */
export async function fetchDocument(address: string): Promise<{ text: string; isPdf: boolean }> {
    let url = address;
    let cookies: string[] = [];
    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
        const response = await fetch(url, {
            headers: { ...BROWSER_HEADERS, ...(cookies.length > 0 ? { cookie: cookies.join('; ') } : {}) },
            redirect: 'manual',
            signal: AbortSignal.timeout(30_000),
        });
        const location = response.headers.get('location');
        if (response.status >= 300 && response.status < 400 && location) {
            const next = new URL(location, url);
            const received = response.headers.getSetCookie().map((cookie) => cookie.split(';')[0]);
            cookies = next.origin === new URL(url).origin ? [...cookies, ...received] : [];
            url = next.href;
            continue;
        }
        if (!response.ok) throw new Error(`HTTP ${response.status} : ${url}`);

        const body = Buffer.from(await response.arrayBuffer());
        if (body.subarray(0, 4).toString('latin1') !== '%PDF') return { text: body.toString('utf8'), isPdf: false };
        const parser = new PDFParse({ data: body });
        try {
            return { text: (await parser.getText()).text, isPdf: true };
        } finally {
            await parser.destroy();
        }
    }
    throw new Error(`Trop de redirections : ${address}`);
}

/**
 * Convertit un HTML en texte ligne par ligne. Par défaut, le contenu masqué est
 * retiré ; `includeHidden` le conserve pour lire les modales (mentions légales…)
 * qui ne sont pas affichées au chargement mais restent présentes dans le DOM.
 */
export function extractVisibleTextFromHtml(html: string, options: { includeHidden?: boolean } = {}): string {
    const $ = load(html);
    $(options.includeHidden
        ? 'script, style, noscript, template'
        : 'script, style, noscript, template, [hidden], [aria-hidden="true"], [style*="display:none"], [style*="display: none"]').remove();
    $('br').replaceWith('\n');
    $('h1, h2, h3, h4, h5, h6, p, li, article, section, button, a, label, td, th').each((_, element) => {
        $(element).prepend('\n').append('\n');
    });
    return $('body').text()
        .replace(/\u00a0|\u202f/g, ' ')
        .split('\n')
        .map((line) => line.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .join('\n');
}

const REPOSITORY = 'Mojang/bedrock-samples';
let cached,
  expires = 0;
function selectAssets(releases) {
  return releases
    .filter(r => !r.draft)
    .flatMap(r =>
      (r.assets || [])
        .filter(
          a =>
            /-full\.zip$/i.test(a.name) &&
            a.browser_download_url?.startsWith('https://github.com/' + REPOSITORY + '/releases/download/'),
        )
        .map(a => ({
          tag: r.tag_name,
          name: a.name,
          url: a.browser_download_url,
          size: a.size,
          digest: a.digest,
          prerelease: !!r.prerelease,
          published: r.published_at,
          repository: REPOSITORY,
        })),
    );
}
async function request(suffix) {
  const response = await fetch('https://api.github.com/repos/' + REPOSITORY + suffix, {
    signal: AbortSignal.timeout(20000),
    headers: { 'User-Agent': 'Bedrock-UI-Manager', 'Accept': 'application/vnd.github+json' },
  });
  if (!response.ok)
    throw Error(
      response.status === 403
        ? 'GitHub limitou as consultas. Tente novamente mais tarde.'
        : 'GitHub HTTP ' + response.status,
    );
  return response.json();
}
async function officialReleases({ refresh = false } = {}) {
  if (!refresh && cached && Date.now() < expires) return cached;
  cached = selectAssets(await request('/releases?per_page=40'));
  expires = Date.now() + 300000;
  return cached;
}
async function recommendedRelease() {
  const releases = await officialReleases();
  const stable = releases.find(a => !a.prerelease);
  if (!stable) throw Error('Nenhum pacote oficial estável completo foi encontrado. Use a seleção manual.');
  return stable;
}
async function releaseByTag(tag) {
  const row = selectAssets([await request('/releases/tags/' + encodeURIComponent(tag))])[0];
  if (!row) throw Error('Pacote completo indisponível para esta versão.');
  return row;
}
module.exports = { selectAssets, officialReleases, recommendedRelease, releaseByTag };

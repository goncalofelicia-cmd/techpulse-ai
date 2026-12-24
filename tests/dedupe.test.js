// @ts-check
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { articleId, groupDuplicates, isFresh, normalizeUrl } from '../pipeline/dedupe.js';

const now = new Date('2026-12-16T12:00:00Z');
const hoursAgo = (/** @type {number} */ h) => new Date(now.getTime() - h * 3_600_000).toISOString();

/** @returns {import('../pipeline/types.js').RawItem & {id: string}} */
const item = (changes = {}) => {
  const base = {
    sourceId: 'techcrunch', title: 'OpenAI launches GPT-6 model', url: 'https://a.example/1',
    publishedAt: hoursAgo(5), author: null, excerpt: '', image: null, ...changes,
  };
  return { ...base, id: articleId(base.url) };
};

describe('normalizeUrl e articleId', () => {
  test('tira tudo o que não identifica a página', () => {
    assert.equal(normalizeUrl('https://www.Site.com/a/?utm_source=x&ref=hn&id=3#top'), 'https://site.com/a?id=3');
    assert.equal(normalizeUrl('http://site.com/a'), 'https://site.com/a');
  });
  test('a mesma página tem sempre o mesmo id', () => {
    assert.match(articleId('https://site.com/a'), /^[0-9a-f]{12}$/);
    assert.equal(articleId('https://site.com/a'), articleId('http://www.site.com/a/?utm_medium=rss'));
    assert.notEqual(articleId('https://site.com/a'), articleId('https://site.com/b'));
  });
});

test('isFresh: só entre agora e há 72 horas', () => {
  assert.equal(isFresh(item({ publishedAt: hoursAgo(71) }), now), true);
  assert.equal(isFresh(item({ publishedAt: hoursAgo(73) }), now), false);
  assert.equal(isFresh(item({ publishedAt: null }), now), false);
  assert.equal(isFresh(item({ publishedAt: hoursAgo(-0.5) }), now), true); // relógios desacertados
  assert.equal(isFresh(item({ publishedAt: hoursAgo(-2) }), now), false);
});

describe('groupDuplicates', () => {
  const verge = { sourceId: 'verge', url: 'https://b.example/1', title: 'OpenAI Launches the GPT-6 Model', publishedAt: hoursAgo(4) };

  test('junta a mesma notícia de duas fontes e fica com a primeira', () => {
    const result = groupDuplicates([item(verge), item()]);
    assert.equal(result.length, 1);
    assert.equal(result[0].sourceId, 'techcrunch');
    assert.equal(result[0].coverage, 2);
    assert.deepEqual(result[0].alsoIn, [{ sourceId: 'verge', id: articleId(verge.url), url: verge.url, title: verge.title }]);
  });
  test('reconhece a mesma notícia escrita de outra forma', () => {
    const others = ['Apple opens a store in Lisbon', 'New Linux kernel released', 'Startup raises money for robots', 'Meta reports results', 'Researchers study smart batteries']
      .map((title, i) => item({ title, url: `https://c.example/${i}`, sourceId: 'wired' }));
    const a = item({ title: 'Meta ordered to stop selling smart glasses in the Netherlands' });
    const b = item({ ...verge, title: 'Dutch court orders Meta to halt sales of smart glasses in the Netherlands' });
    assert.equal(groupDuplicates([...others, a, b]).length, others.length + 1);
  });
  test('mesma empresa e quase à mesma hora: chega serem parecidas', () => {
    const others = ['Apple opens a store in Lisbon', 'New Linux kernel released', 'Startup raises money for robots', 'Researchers study smart batteries', 'Court hears a privacy case']
      .map((title, i) => item({ title, url: `https://c.example/${i}`, sourceId: 'wired' }));
    const a = item({ title: 'SpaceX says it deliberately slowed Starlink in Ukraine', excerpt: 'The company gave an answer to Congress about the war.' });
    const b = { ...verge, title: 'Facing congressional inquiries, SpaceX details its restrictions on Starlink in Ukraine', excerpt: 'Senators wanted to know who took the decision and when.' };
    const count = (/** @type {object} */ changes) => groupDuplicates([...others, a, item({ ...b, ...changes })]).length - others.length;
    assert.equal(count({}), 1);
    assert.equal(count({ publishedAt: hoursAgo(25) }), 2); // já não é à mesma hora
    assert.equal(count({ title: b.title.replace('SpaceX', 'Company') }), 2); // não se sabe se é a mesma empresa
  });
  describe('grupos de três ou mais', () => {
    const others = ['Apple opens a store in Lisbon', 'New Linux kernel released', 'Startup raises money for robots', 'Researchers study smart batteries', 'Court hears a privacy case', 'Google opens an office']
      .map((title, i) => item({ title, url: `https://c.example/${i}`, sourceId: 'wired' }));
    const a = item({ title: 'Apply mitigations now for this unpatched Windows SMB bug' });
    const b = item({ ...verge, title: 'Microsoft shares mitigations for unpatched Windows SMB flaw' });
    const c = item({ sourceId: 'krebs', url: 'https://d.example/1', title: 'Microsoft warns of SMB flaw that defeats signing', publishedAt: hoursAgo(3) });

    test('basta ser parecida com uma das que já estão no grupo', () => {
      const result = groupDuplicates([...others, a, b, c]);
      assert.equal(result.length, others.length + 1);
      assert.equal(result.find((x) => x.id === a.id)?.coverage, 3);
    });
    test('também quando o grupo vem de uma recolha anterior', () => {
      assert.equal(groupDuplicates([c], groupDuplicates([...others, a, b])).length, others.length + 1);
    });
    test('o texto de uma repetida que volta no feed também serve para comparar', () => {
      const long = 'Attackers can relay sessions because the signing step is skipped, researchers from Lisbon found.';
      const first = groupDuplicates([...others, a, item({ ...b, excerpt: long })]);
      const later = item({ sourceId: 'krebs', url: 'https://d.example/2', title: 'Signing skipped: how sessions get relayed', excerpt: long, publishedAt: hoursAgo(3) });
      assert.equal(groupDuplicates([item({ ...b, excerpt: long }), later], first).length, others.length + 1);
    });
    test('duas já guardadas em separado juntam-se, e nenhum id se perde', () => {
      const alone = (/** @type {any} */ x) => ({ ...x, coverage: 1, alsoIn: [] });
      const result = groupDuplicates([], [...others.map(alone), alone(b), { ...alone(c), points: 9 }, alone(a)]);
      assert.equal(result.length, others.length + 1);
      const merged = result.find((x) => x.coverage === 3);
      assert.equal(merged?.points, 9);
      assert.deepEqual([merged?.id, ...(merged?.alsoIn.map((o) => o.id) ?? [])].sort(), [a.id, b.id, c.id].sort());
    });
    test('a mesma fonte não entra duas vezes no grupo com artigos diferentes', () => {
      const again = item({ ...c, sourceId: 'verge' });
      assert.equal(groupDuplicates([...others, a, b, again]).length, others.length + 2);
    });
  });
  test('uma repetida já reconhecida continua reconhecida, mesmo que o título mude', () => {
    const once = groupDuplicates([item(), item(verge)]);
    const twice = groupDuplicates([item({ ...verge, title: 'Título totalmente reescrito pela redação' })], once);
    assert.equal(twice.length, 1);
    assert.equal(twice[0].coverage, 2);
  });
  test('não junta notícias diferentes', () => {
    assert.equal(groupDuplicates([item(), item({ ...verge, title: 'Apple opens a new store in Lisbon' })]).length, 2);
  });
  test('não junta versões diferentes do mesmo produto', () => {
    assert.equal(groupDuplicates([item(), item({ ...verge, title: 'OpenAI launches GPT-5 model' })]).length, 2);
  });
  test('não junta títulos iguais com 3 dias de diferença', () => {
    assert.equal(groupDuplicates([item(), item({ ...verge, publishedAt: hoursAgo(77) })]).length, 2);
  });
  test('a mesma fonte não conta duas vezes', () => {
    const result = groupDuplicates([item(), item()]);
    assert.equal(result.length, 1);
    assert.equal(result[0].coverage, 1);
  });
  test('o Hacker News soma pontos à notícia original', () => {
    const hn = item({ sourceId: 'hackernews', title: 'Outro título', points: 90, publishedAt: hoursAgo(6) });
    const [result] = groupDuplicates([hn, item()]);
    assert.equal(result.sourceId, 'techcrunch');
    assert.equal(result.points, 90);
    assert.equal(result.alsoIn[0].sourceId, 'hackernews');
    assert.equal(result.coverage, 2);
  });
  test('uma notícia já guardada mantém o id, e repetir não muda nada', () => {
    const saved = groupDuplicates([item(verge)]);
    const once = groupDuplicates([item()], saved);
    const twice = groupDuplicates([item()], once);
    assert.equal(once.length, 1);
    assert.equal(once[0].id, saved[0].id);
    assert.equal(once[0].coverage, 2);
    assert.deepEqual(twice, once);
  });
});

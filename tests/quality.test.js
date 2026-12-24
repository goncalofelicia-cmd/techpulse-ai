// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isNotNews } from '../pipeline/quality.js';

test('reconhece promoções, guias de compras e conversas', () => {
  for (const title of [
    'This smart thermostat is 25 percent off for today only', 'A great e-reader that’s $30 off today', 'Hotel promo codes and coupons',
    '25 thoughtful digital gifts you can still pick up', '6 Best Prepaid Phone Plans (2026)', 'The Best Air Purifier for Home in 2026', 'The best Black Friday laptop deals',
    'Ask HN: Who is hiring?', 'Tell HN: Merry Christmas',
    '[VIRTUAL EVENT] Know Your Attack Surface', '[Webinar] How to stop ransomware',
  ]) assert.equal(isNotNews(title), true, title);
});
test('não apanha notícias a sério', () => {
  for (const title of [
    'OpenAI signs $10 billion deal with chipmaker', 'The best tech of 2026 wasn’t the stuff companies wanted me to buy', 'Layoffs hit 25 percent of staff',
    'Regulator kicks off probe into cloud deals', 'Startup gifts robots to schools', 'Show HN: A new database', 'Ask Jeeves returns', 'Webinar platform hacked',
  ]) assert.equal(isNotNews(title), false, title);
});

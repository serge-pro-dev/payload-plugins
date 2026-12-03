import { describe, expect, it } from 'vitest'

import { parseSnippet } from '../src/lib/parseSnippet.js'

describe('parseSnippet', () => {
  it('returns nothing for empty input', () => {
    const empty = { scripts: [], noscripts: [], ignoredTags: [] }

    expect(parseSnippet(null)).toEqual(empty)
    expect(parseSnippet('   ')).toEqual(empty)
  })

  it('keeps data-* attributes and boolean attributes', () => {
    const { scripts } = parseSnippet(
      '<script defer data-domain="example.com" src="https://plausible.io/js/script.js"></script>',
    )

    expect(scripts).toEqual([
      {
        attrs: {
          defer: '',
          'data-domain': 'example.com',
          src: 'https://plausible.io/js/script.js',
        },
        content: '',
      },
    ])
  })

  it('preserves document order of external and inline scripts', () => {
    const { scripts } = parseSnippet(
      '<script src="https://cdn.example.com/lib.js"></script><script>lib.init()</script>',
    )

    expect(scripts.map((script) => script.attrs.src ?? script.content)).toEqual([
      'https://cdn.example.com/lib.js',
      'lib.init()',
    ])
  })

  it('drops attributes that are not allowed', () => {
    const { scripts } = parseSnippet('<script class="x" onload="evil()" src="/a.js"></script>')

    expect(scripts[0]?.attrs).toEqual({ src: '/a.js' })
  })

  it('finds scripts nested in other elements', () => {
    const { scripts } = parseSnippet('<div><script>window.a = 1</script></div>')

    expect(scripts).toHaveLength(1)
    expect(scripts[0]?.content).toBe('window.a = 1')
  })

  it('skips empty scripts', () => {
    expect(parseSnippet('<script></script>').scripts).toEqual([])
  })

  it('keeps the inner HTML of <noscript> pixels verbatim', () => {
    const pixel = '<img height="1" width="1" style="display:none" src="https://px.example.com/tr?id=1" alt="" />'
    const { scripts, noscripts, ignoredTags } = parseSnippet(
      `<script>fbq('init','1')</script><noscript>${pixel}</noscript>`,
    )

    expect(scripts.map((script) => script.content)).toEqual(["fbq('init','1')"])
    expect(noscripts).toEqual([pixel])
    expect(ignoredTags).toEqual([])
  })

  it('does not treat scripts inside <noscript> as scripts', () => {
    const { scripts, noscripts } = parseSnippet('<noscript><script>nope()</script></noscript>')

    expect(scripts).toEqual([])
    expect(noscripts).toEqual(['<script>nope()</script>'])
  })

  it('finds <noscript> nested in other elements and skips empty ones', () => {
    const { noscripts } = parseSnippet(
      '<div><noscript><img src="/a.gif" alt="" /></noscript></div><noscript>  </noscript>',
    )

    expect(noscripts).toEqual(['<img src="/a.gif" alt="" />'])
  })

  it('reports ignored top-level tags other than script and noscript', () => {
    const { ignoredTags } = parseSnippet('<img src="/pixel.gif"><style>a{}</style><script>x()</script>')

    expect(ignoredTags.sort()).toEqual(['img', 'style'])
  })
})

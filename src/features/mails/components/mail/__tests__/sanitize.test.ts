import { sanitizeEmailHtml } from '../utils'

describe('sanitizeEmailHtml — XSS regression (SEC-12)', () => {
  it('removes <script> blocks', () => {
    const out = sanitizeEmailHtml('<p>hi<script>alert(1)</script></p>')
    expect(out).not.toContain('<script')
    expect(out).not.toContain('alert(1)')
  })

  it('removes event handlers', () => {
    const out = sanitizeEmailHtml('<img src="x.png" onerror="alert(1)">')
    expect(out.toLowerCase()).not.toContain('onerror')
  })

  it('blocks plain javascript: hrefs', () => {
    const out = sanitizeEmailHtml('<a href="javascript:alert(1)">click</a>')
    expect(out.toLowerCase()).not.toContain('javascript:')
  })

  it('blocks entity-encoded javascript: hrefs (regex bypass)', () => {
    const out = sanitizeEmailHtml(
      '<a href="java&#x73;cript:alert(1)">click</a>'
    )
    expect(out.toLowerCase()).not.toContain('javascript:')
    expect(out.toLowerCase()).not.toContain('java&#x73;cript')
  })

  it('blocks javascript: hrefs with leading whitespace (regex bypass)', () => {
    // Browsers trim whitespace in URL attribute values before parsing the scheme
    const out = sanitizeEmailHtml(
      '<a href="\n \t javascript:alert(1)">click</a>'
    )
    expect(out.toLowerCase()).not.toContain('javascript:')
  })

  it('blocks data: URIs that are not images', () => {
    const out = sanitizeEmailHtml(
      '<img src="data:text/html;base64,PHNjcmlwdD4=">'
    )
    expect(out.toLowerCase()).not.toContain('data:text/html')
  })

  it('removes iframe/object/embed/form/base/meta-refresh', () => {
    const out = sanitizeEmailHtml(
      '<iframe src="https://evil.example"></iframe>' +
        '<object data="x"></object><embed src="y"><form action="https://evil"></form>' +
        '<base href="https://evil.example"><meta http-equiv="refresh" content="0;url=https://evil">'
    )
    expect(out.toLowerCase()).not.toContain('iframe')
    expect(out.toLowerCase()).not.toContain('object')
    expect(out.toLowerCase()).not.toContain('<embed')
    expect(out.toLowerCase()).not.toContain('<form')
    expect(out.toLowerCase()).not.toContain('<base')
    expect(out.toLowerCase()).not.toContain('http-equiv')
  })

  it('keeps benign mail markup and text', () => {
    const out = sanitizeEmailHtml(
      '<p><b>Hello</b> <a href="https://ok.example">link</a></p>'
    )
    expect(out).toContain('<b>Hello</b>')
    expect(out).toContain('href="https://ok.example"')
  })

  it('returns empty string on non-string / empty input', () => {
    expect(sanitizeEmailHtml('')).toBe('')
    expect(sanitizeEmailHtml(null as unknown as string)).toBe('')
    expect(sanitizeEmailHtml(undefined as unknown as string)).toBe('')
  })
})

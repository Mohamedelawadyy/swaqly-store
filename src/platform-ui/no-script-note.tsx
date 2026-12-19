/**
 * What a browser-only platform page shows with JavaScript off: the note that it needs JavaScript, and a rule that hides
 * the waiting state its island drew on the server (marked `data-plt-waiting`), which would otherwise never go away.
 * Inside <noscript>, so nothing changes for anyone with JavaScript.
 */
export function NoScriptNote({ text }: { text: string }) {
  return (
    <noscript>
      <style>{'[data-plt-waiting]{display:none}'}</style>
      <p className="plt-cart__loading">{text}</p>
    </noscript>
  )
}

/*
 * The friend's code a ?ref= link left in the souqly_ref cookie (src/lib/request.ts sets it; that module is not for the
 * browser). Forgotten once the order is placed, refused, replaced by a coupon or removed (spec 2026-12-17 §7).
 */
export function forgetFriendCode(): void {
  document.cookie = 'souqly_ref=; Max-Age=0; path=/; SameSite=Lax'
}

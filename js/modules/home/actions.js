// Bind home dashboard actions through DOM events instead of inline JavaScript.
// This avoids broken attributes when an action contains quoted arguments.
export function bindDashboardActions(root, handlers) {
  if (!root || typeof root.querySelectorAll !== 'function') return 0
  let bound = 0
  root.querySelectorAll('[data-dashboard-action]').forEach(button => {
    const action = button.dataset?.dashboardAction
    const handler = handlers?.[action]
    if (typeof handler !== 'function') return
    button.addEventListener('click', handler)
    bound += 1
  })
  return bound
}

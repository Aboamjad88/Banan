// Optional listing metadata must settle independently and never update a
// listing after navigation, sign-out, or a subsequent refresh.
/**
 * @template T
 * @param {PromiseLike<T>} promise
 * @param {() => boolean} isCurrent
 * @param {(value: T) => void} onSuccess
 * @param {() => void} onFailure
 */
export function observeListingExtra(promise, isCurrent, onSuccess, onFailure) {
  return Promise.resolve(promise).then(
    value => { if (isCurrent()) onSuccess(value); },
    () => { if (isCurrent()) onFailure(); },
  );
}

/** A model call that did not end in a usable reply. */
export abstract class ModelError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

/** There are no credentials, or the service does not accept them. */
export class ModelNotConfiguredError extends ModelError {}

/** The service could not be reached, is overloaded, or rejected the request. */
export class ModelUnavailableError extends ModelError {}

/** The model declined to answer. */
export class ModelDeclinedError extends ModelError {}

/** The reply was cut off or does not have the requested shape. */
export class ModelOutputIncompleteError extends ModelError {}

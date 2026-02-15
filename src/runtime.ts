let _runtime: any = null;
let _statusSink: ((patch: Record<string, any>) => void) | null = null;

export function setForgeChatRuntime(runtime: any) {
  _runtime = runtime;
}

export function getForgeChatRuntime(): any {
  if (!_runtime) {
    throw new Error("ForgeChat runtime not initialized");
  }
  return _runtime;
}

export function setGatewayStatusSink(sink: ((patch: Record<string, any>) => void) | null) {
  _statusSink = sink;
}

export function getGatewayStatusSink(): ((patch: Record<string, any>) => void) | null {
  return _statusSink;
}

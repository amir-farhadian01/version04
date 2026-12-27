/// The client for one call to the server. In a browser it takes the session
/// cookie along; elsewhere [ApiService] keeps and sends that cookie itself.
library;

export 'session_client_io.dart'
    if (dart.library.js_interop) 'session_client_web.dart';

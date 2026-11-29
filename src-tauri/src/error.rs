use std::fmt;

#[derive(Debug)]
pub enum DataError {
    Request(String),
    Status(u16, String),
    Bot(u16, String),
    Parse(String),
    Missing(String),
}

impl fmt::Display for DataError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            DataError::Request(message) => write!(f, "network error: {message}"),
            DataError::Status(code, url) => write!(f, "HTTP {code} from {url}"),
            DataError::Bot(code, url) => write!(
                f,
                "HTTP {code} from {url}; TapSeda requires the browser User-Agent + Referer + trailing slash; if this is 403 in production it is Cloudflare/WCDN — set CF_CLEARANCE in .env"
            ),
            DataError::Parse(message) => write!(f, "could not parse the API response: {message}"),
            DataError::Missing(message) => write!(f, "{message}"),
        }
    }
}

impl std::error::Error for DataError {}

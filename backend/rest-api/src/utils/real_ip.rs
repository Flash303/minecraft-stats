use std::env;
use std::net::{IpAddr, SocketAddr};
use std::sync::LazyLock;

use axum::http::HeaderMap;

static SSR_SECRET: LazyLock<Option<String>> =
    LazyLock::new(|| env::var("SSR_SECRET").ok().filter(|s| !s.is_empty()));

/// Client IP from sources a client cannot forge: our own SSR, then Cloudflare.
pub fn trusted_client_ip(headers: &HeaderMap) -> Option<IpAddr> {
    find_trusted_ip(headers, SSR_SECRET.as_deref())
}

fn find_trusted_ip(headers: &HeaderMap, ssr_secret: Option<&str>) -> Option<IpAddr> {
    let is_our_ssr = ssr_secret.is_some() && header(headers, "x-ssr-secret") == ssr_secret;

    let visitor_ip = if is_our_ssr {
        parse_ip(headers, "x-ssr-client-ip")
    } else {
        None
    };
    visitor_ip.or_else(|| parse_ip(headers, "cf-connecting-ip"))
}

pub fn get_client_ip(headers: &HeaderMap, connection: &SocketAddr) -> IpAddr {
    trusted_client_ip(headers).unwrap_or_else(|| connection.ip())
}

fn header<'a>(headers: &'a HeaderMap, name: &str) -> Option<&'a str> {
    headers.get(name)?.to_str().ok()
}

fn parse_ip(headers: &HeaderMap, name: &str) -> Option<IpAddr> {
    header(headers, name)?.trim().parse().ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    const FRONTEND: &str = "192.0.2.1";
    const VISITOR: &str = "2001:db8::42";

    fn find_ip(sent_secret: &str, visitor_ip: &str, ssr_secret: Option<&str>) -> String {
        let mut headers = HeaderMap::new();
        headers.insert("cf-connecting-ip", FRONTEND.parse().unwrap());
        headers.insert("x-ssr-secret", sent_secret.parse().unwrap());
        headers.insert("x-ssr-client-ip", visitor_ip.parse().unwrap());
        find_trusted_ip(&headers, ssr_secret).unwrap().to_string()
    }

    #[test]
    fn right_secret_gives_the_visitor_ip() {
        assert_eq!(find_ip("s3cret", VISITOR, Some("s3cret")), VISITOR);
    }

    #[test]
    fn wrong_secret_is_ignored() {
        assert_eq!(find_ip("guess", VISITOR, Some("s3cret")), FRONTEND);
        assert_eq!(find_ip("", VISITOR, Some("s3cret")), FRONTEND);
    }

    #[test]
    fn visitor_ip_is_ignored_without_configured_secret() {
        assert_eq!(find_ip("guess", VISITOR, None), FRONTEND);
        assert_eq!(find_ip("", VISITOR, None), FRONTEND);
    }

    #[test]
    fn invalid_visitor_ip_is_ignored() {
        assert_eq!(find_ip("s3cret", "nope", Some("s3cret")), FRONTEND);
    }
}

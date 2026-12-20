use openssl::error::ErrorStack;
use openssl::rand::rand_bytes;
use openssl::sha::Sha1;

/// Hash of a fresh random handshake, as a client would send it to `hasJoined`.
pub fn random_server_hash() -> Result<String, ErrorStack> {
    let mut shared_secret = [0u8; 16];
    let mut public_key = [0u8; 128];
    rand_bytes(&mut shared_secret)?;
    rand_bytes(&mut public_key)?;
    Ok(minecraft_hash(&[b"", &shared_secret, &public_key]))
}

/// Minecraft's signed hexadecimal SHA-1 digest.
fn minecraft_hash(parts: &[&[u8]]) -> String {
    let mut hasher = Sha1::new();
    for part in parts {
        hasher.update(part);
    }
    let mut digest = hasher.finish();

    let is_negative = digest[0] & 0x80 != 0;
    if is_negative {
        twos_complement(&mut digest);
    }

    let hex = hex::encode(digest);
    let hex = match hex.trim_start_matches('0') {
        "" => "0",
        trimmed => trimmed,
    };

    if is_negative {
        format!("-{hex}")
    } else {
        hex.to_string()
    }
}

fn twos_complement(bytes: &mut [u8]) {
    let mut carry = true;
    for byte in bytes.iter_mut().rev() {
        *byte = !*byte;
        if carry {
            let (value, overflow) = byte.overflowing_add(1);
            *byte = value;
            carry = overflow;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn matches_known_minecraft_digests() {
        assert_eq!(
            minecraft_hash(&[b"Notch"]),
            "4ed1f46bbe04bc756bcb17c0c7ce3e4632f06a48"
        );
        assert_eq!(
            minecraft_hash(&[b"jeb_"]),
            "-7c9d5b0044c130109a5d7b5fb5c317c02b4e28c1"
        );
        assert_eq!(
            minecraft_hash(&[b"simon"]),
            "88e16a1019277b15d58faf0541e11910eb756f6"
        );
    }

    #[test]
    fn hashes_parts_as_one_message() {
        assert_eq!(
            minecraft_hash(&[b"No", b"", b"tch"]),
            minecraft_hash(&[b"Notch"])
        );
    }
}

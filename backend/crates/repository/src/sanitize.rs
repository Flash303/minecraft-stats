use serde_json::Value;

pub fn clean_string(s: String) -> String {
    if s.contains('\0') {
        s.replace('\0', "")
    } else {
        s
    }
}

pub fn clean_optional_string(opt: Option<String>) -> Option<String> {
    opt.map(clean_string)
}

pub fn clean_str(s: &str) -> String {
    if s.contains('\0') {
        s.replace('\0', "")
    } else {
        s.to_string()
    }
}

pub fn clean_optional_str(opt: Option<&str>) -> Option<String> {
    opt.map(|s| clean_str(s))
}

pub fn clean_json(value: Value) -> Value {
    match value {
        Value::String(s) => Value::String(clean_string(s)),
        Value::Array(arr) => Value::Array(arr.into_iter().map(clean_json).collect()),
        Value::Object(map) => Value::Object(
            map.into_iter()
                .map(|(k, v)| {
                    let k = if k.contains('\0') {
                        k.replace('\0', "")
                    } else {
                        k
                    };
                    (k, clean_json(v))
                })
                .collect(),
        ),
        other => other,
    }
}

pub fn clean_optional_json(opt: Option<Value>) -> Option<Value> {
    opt.map(clean_json)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn removes_nul_from_string() {
        assert_eq!(clean_string("a\0b\0c".to_string()), "abc");
        assert_eq!(clean_string("clean".to_string()), "clean");
    }

    #[test]
    fn removes_nul_from_json() {
        let v = json!({"text": "a\0b", "extra": ["c\0", {"text": "d\0e"}]});
        let cleaned = clean_json(v);
        assert_eq!(
            cleaned,
            json!({"text": "ab", "extra": ["c", {"text": "de"}]})
        );
    }
}

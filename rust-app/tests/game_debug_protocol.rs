use bedrock_ui_manager_rust::game_debug_protocol::{
    encode, FrameDecoder, Handshake, MAX_FRAME_BYTES,
};
use serde_json::json;

#[test]
fn fragmented_frames_preserve_original_text_and_multiple_messages() {
    let message = json!({"type":"event","event":{"type":"PrintEvent","message":"  §rpkui\u{200b}\nbutton / text  ","logLevel":2}});
    let bytes = encode(&message).unwrap();
    for boundary in 0..=bytes.len() {
        let mut decoder = FrameDecoder::default();
        let mut messages = Vec::new();
        decoder.push(&bytes[..boundary], &mut messages).unwrap();
        decoder.push(&bytes[boundary..], &mut messages).unwrap();
        assert_eq!(messages, vec![message.clone()]);
    }
    let mut bytes = bytes.clone();
    bytes.extend(
        encode(&json!({"type":"event","event":{"type":"SchemaEvent","descriptors":[]}})).unwrap(),
    );
    let mut messages = Vec::new();
    FrameDecoder::default().push(&bytes, &mut messages).unwrap();
    assert_eq!(messages.len(), 2);
}

#[test]
fn malformed_or_oversized_messages_are_rejected_before_body_allocation() {
    for header in [
        b"zzzzzzzz\n".as_slice(),
        b"00000000\n",
        b"00000002x",
        b"ffffffff\n",
    ] {
        assert!(FrameDecoder::default()
            .push(header, &mut Vec::new())
            .is_err());
    }
    assert!(FrameDecoder::default()
        .push(
            format!("{:08x}\n", MAX_FRAME_BYTES + 1).as_bytes(),
            &mut Vec::new()
        )
        .is_err());
    assert!(FrameDecoder::default()
        .push(b"00000002\nx\n", &mut Vec::new())
        .is_err());
}

#[test]
fn a_malformed_frame_does_not_discard_earlier_messages_from_the_same_read() {
    let message = json!({"type":"event","event":{"type":"PrintEvent","message":"retained"}});
    let mut bytes = encode(&message).unwrap();
    bytes.extend(b"invalid!\n");
    let mut parsed = Vec::new();
    assert!(FrameDecoder::default().push(&bytes, &mut parsed).is_err());
    assert_eq!(parsed, vec![message]);
}

#[test]
fn handshake_does_not_guess_a_module_or_bypass_a_required_passcode() {
    let event = json!({"type":"event","event":{"type":"ProtocolEvent","version":11,"plugins":[
        {"name":"First","module_uuid":"11111111-1111-4111-8111-111111111111"},
        {"name":"Second","module_uuid":"22222222-2222-4222-8222-222222222222"}
    ],"require_passcode":true}});
    let handshake = Handshake::from_message(&event).unwrap().unwrap();
    assert!(handshake.response(None, None).is_err());
    assert!(handshake
        .response(None, Some("local-secret"))
        .unwrap_err()
        .contains("Escolha"));
    assert!(handshake
        .response(Some("11111111-1111-4111-8111-111111111111"), None)
        .is_err());
    assert!(handshake
        .response(Some("unknown"), Some("local-secret"))
        .is_err());
    let response = handshake
        .response(
            Some("22222222-2222-4222-8222-222222222222"),
            Some("local-secret"),
        )
        .unwrap();
    assert_eq!(
        response["target_module_uuid"],
        "22222222-2222-4222-8222-222222222222"
    );
    assert_eq!(response["passcode"], "local-secret");
    assert!(Handshake::from_message(
        &json!({"type":"event","event":{"type":"ProtocolEvent","version":999,"plugins":[]}})
    )
    .is_err());
}

#[test]
fn legacy_and_diagnostics_handshakes_echo_the_peer_version_without_leaking_unrequested_secrets() {
    for version in [2, 3, 7, 8, 10, 11] {
        for plugins in [None, Some(json!([]))] {
            let mut event =
                json!({"type":"event","event":{"type":"ProtocolEvent","version":version}});
            if let Some(plugins) = plugins {
                event["event"]["plugins"] = plugins;
            }
            let handshake = Handshake::from_message(&event).unwrap().unwrap();
            let response = handshake.response(None, Some("must-not-leak")).unwrap();
            assert_eq!(response["version"], version);
            assert!(!response.as_object().unwrap().contains_key("passcode"));
            if version == 2 {
                let response = handshake
                    .response(Some("legacy-configured-target"), None)
                    .unwrap();
                assert_eq!(response, json!({"type":"protocol","version":2}));
            }
        }
    }
}

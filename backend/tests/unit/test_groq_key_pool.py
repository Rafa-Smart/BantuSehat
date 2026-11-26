from app.infrastructure.ai.groq_key_pool import GroqKeyPool, parse_groq_api_keys


def test_parse_groq_api_keys_deduplicates_and_trims() -> None:
    keys = parse_groq_api_keys(" gsk_a , gsk_b\n gsk_a , ")
    assert keys == ["gsk_a", "gsk_b"]
    assert parse_groq_api_keys("") == []


def test_groq_key_pool_rotates_round_robin_and_skips_cooled_key() -> None:
    pool = GroqKeyPool(["gsk_1", "gsk_2", "gsk_3"])
    assert pool.next_key() == "gsk_1"
    assert pool.next_key() == "gsk_2"
    assert pool.next_key() == "gsk_3"
    assert pool.next_key() == "gsk_1"

    pool.mark_rate_limited("gsk_2", 60.0)
    picked = [pool.next_key(), pool.next_key(), pool.next_key()]
    assert "gsk_2" not in picked
    assert set(picked) == {"gsk_1", "gsk_3"}

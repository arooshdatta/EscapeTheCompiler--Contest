from app.content.rooms import ROOMS


def test_every_room_has_starter_templates_for_all_supported_languages():
    languages = {"python", "javascript", "cpp", "java"}

    for room in ROOMS:
        assert set(room.starter_codes) == languages, room.id
        for language in languages:
            assert room.starter_codes[language].strip(), (room.id, language)
            assert room.entrypoints.get(language), (room.id, language)


"""Collaboration : invitations (lecteur / éditeur), lien de partage public, contrôles d'accès."""
import uuid


def _signup(client, label):
    email = f"share-{label}-{uuid.uuid4().hex[:8]}@example.com"
    res = client.post("/api/auth/signup", json={"name": f"User {label}", "email": email, "password": "password123"})
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['token']}"}, email


def _blank(client, headers):
    res = client.post("/api/decks/blank", headers=headers)
    assert res.status_code == 201
    return res.json()["id"]


def test_owner_invites_viewer_who_can_read_but_not_edit(client):
    owner, _ = _signup(client, "own1")
    guest, guest_email = _signup(client, "guest1")
    deck_id = _blank(client, owner)

    res = client.post(f"/api/decks/{deck_id}/members", headers=owner,
                      json={"email": guest_email, "role": "viewer"})
    assert res.status_code == 201
    assert res.json()["role"] == "viewer"

    # le lecteur voit la présentation dans sa liste et peut la consulter
    ids = [d["id"] for d in client.get("/api/decks", headers=guest).json()]
    assert deck_id in ids
    assert client.get(f"/api/decks/{deck_id}", headers=guest).status_code == 200

    # mais ne peut pas la modifier
    denied = client.patch(f"/api/decks/{deck_id}", headers=guest, json={"title": "Piraté"})
    assert denied.status_code == 403


def test_editor_can_modify_deck(client):
    owner, _ = _signup(client, "own2")
    editor, editor_email = _signup(client, "ed2")
    deck_id = _blank(client, owner)
    client.post(f"/api/decks/{deck_id}/members", headers=owner, json={"email": editor_email, "role": "editor"})

    res = client.patch(f"/api/decks/{deck_id}", headers=editor, json={"title": "Titre collaboratif"})
    assert res.status_code == 200
    assert client.get(f"/api/decks/{deck_id}", headers=owner).json()["title"] == "Titre collaboratif"


def test_non_member_gets_404(client):
    owner, _ = _signup(client, "own3")
    stranger, _ = _signup(client, "str3")
    deck_id = _blank(client, owner)
    assert client.get(f"/api/decks/{deck_id}", headers=stranger).status_code == 404


def test_only_owner_can_manage_members_and_delete(client):
    owner, _ = _signup(client, "own4")
    viewer, viewer_email = _signup(client, "v4")
    deck_id = _blank(client, owner)
    client.post(f"/api/decks/{deck_id}/members", headers=owner, json={"email": viewer_email, "role": "editor"})

    assert client.post(f"/api/decks/{deck_id}/members", headers=viewer,
                       json={"email": viewer_email, "role": "viewer"}).status_code == 404
    assert client.delete(f"/api/decks/{deck_id}", headers=viewer).status_code == 404


def test_invite_unknown_email_and_self_invite(client):
    owner, owner_email = _signup(client, "own5")
    deck_id = _blank(client, owner)
    unknown = client.post(f"/api/decks/{deck_id}/members", headers=owner,
                          json={"email": "nobody-here@example.com", "role": "viewer"})
    assert unknown.status_code == 404
    assert client.post(f"/api/decks/{deck_id}/members", headers=owner,
                       json={"email": owner_email, "role": "viewer"}).status_code == 400


def test_invite_rejects_invalid_role(client):
    owner, _ = _signup(client, "own6")
    guest, guest_email = _signup(client, "g6")
    deck_id = _blank(client, owner)
    res = client.post(f"/api/decks/{deck_id}/members", headers=owner,
                      json={"email": guest_email, "role": "admin"})
    assert res.status_code == 422


def test_removed_member_loses_access(client):
    owner, _ = _signup(client, "own7")
    guest, guest_email = _signup(client, "g7")
    deck_id = _blank(client, owner)
    member = client.post(f"/api/decks/{deck_id}/members", headers=owner,
                         json={"email": guest_email, "role": "viewer"}).json()
    assert client.delete(f"/api/decks/{deck_id}/members/{member['userId']}", headers=owner).status_code == 204
    assert client.get(f"/api/decks/{deck_id}", headers=guest).status_code == 404


def test_members_list_and_invitation_notification(client):
    owner, _ = _signup(client, "own8")
    guest, guest_email = _signup(client, "g8")
    deck_id = _blank(client, owner)
    client.post(f"/api/decks/{deck_id}/members", headers=owner, json={"email": guest_email, "role": "viewer"})

    members = client.get(f"/api/decks/{deck_id}/members", headers=owner).json()["members"]
    assert [m["email"] for m in members] == [guest_email]

    notes = client.get("/api/me/notifications", headers=guest)
    assert notes.status_code == 200
    body = notes.json()
    items = body if isinstance(body, list) else body.get("notifications", [])
    assert any("invited you as viewer" in (n.get("text") or "") for n in items)


def test_share_link_is_public_until_revoked(client):
    owner, _ = _signup(client, "own9")
    deck_id = _blank(client, owner)
    assert client.get(f"/api/decks/{deck_id}/link", headers=owner).json()["token"] is None

    token = client.post(f"/api/decks/{deck_id}/link", headers=owner).json()["token"]
    assert token
    # idempotent : le même lien est renvoyé
    assert client.post(f"/api/decks/{deck_id}/link", headers=owner).json()["token"] == token

    public = client.get(f"/api/shared/{token}")  # sans authentification
    assert public.status_code == 200
    assert public.json()["id"] == deck_id
    assert public.json()["author"] == "User own9"

    assert client.delete(f"/api/decks/{deck_id}/link", headers=owner).status_code == 204
    assert client.get(f"/api/shared/{token}").status_code == 404


def test_link_management_is_owner_only(client):
    owner, _ = _signup(client, "own10")
    other, _ = _signup(client, "o10")
    deck_id = _blank(client, owner)
    assert client.post(f"/api/decks/{deck_id}/link", headers=other).status_code == 404

import { useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import AppLayout from "../../layouts/AppLayout";
import Button from "../../components/common/Button";
import EmptyState from "../../components/common/EmptyState";
import Input from "../../components/common/Input";
import Loading from "../../components/common/Loading";
import Modal from "../../components/common/Modal";
import SearchBar from "../../components/common/SearchBar";
import GroupCard from "../../components/groups/GroupCard";
import CreateGroupModal from "../../components/groups/CreateGroupModal";
import { useGroups } from "../../context/GroupsContext";
import "./Groups.css";

const CATEGORIES = ["Tous", "Colocation", "Voyage", "Études"];

function Groups() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { groups, isLoading, error, addGroup, joinGroupByCode } =
        useGroups();

    const [searchQuery, setSearchQuery] = useState(
        () => searchParams.get("q") || ""
    );
    const [activeCategory, setActiveCategory] = useState("Tous");
    const [sortBy, setSortBy] = useState("recent");
    const [isCreateOpen, setIsCreateOpen] = useState(false);

    const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
    const [modalInviteCode, setModalInviteCode] = useState("");
    const [modalInviteError, setModalInviteError] = useState("");
    const [modalInviteSuccess, setModalInviteSuccess] = useState("");
    const [isJoiningModal, setIsJoiningModal] = useState(false);

    const [inviteCode, setInviteCode] = useState("");
    const [inviteMessage, setInviteMessage] = useState("");
    const [inviteSuccess, setInviteSuccess] = useState("");
    const [isJoiningInline, setIsJoiningInline] = useState(false);
    const inviteInputRef = useRef(null);

    const filteredGroups = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        const list = groups.filter((group) => {
            const matchesCategory =
                activeCategory === "Tous" || group.category === activeCategory;
            const matchesQuery =
                !query ||
                group.name.toLowerCase().includes(query) ||
                group.description.toLowerCase().includes(query) ||
                group.currency.toLowerCase().includes(query);

            return matchesCategory && matchesQuery;
        });

        return [...list].sort((a, b) => {
            if (sortBy === "name") {
                return a.name.localeCompare(b.name, "fr");
            }
            if (sortBy === "balance") {
                return Math.abs(b.balance) - Math.abs(a.balance);
            }
            return (b.createdAt || "").localeCompare(a.createdAt || "");
        });
    }, [groups, searchQuery, activeCategory, sortBy]);

    const handleJoinSubmit = async (e) => {
        e.preventDefault();
        setInviteMessage("");
        setInviteSuccess("");

        const trimmed = inviteCode.trim();
        if (!trimmed) {
            setInviteMessage("Veuillez saisir un code d'invitation.");
            return;
        }

        setIsJoiningInline(true);
        try {
            const result = await joinGroupByCode(trimmed);
            setInviteCode("");
            setInviteSuccess(
                result.message || "Vous avez rejoint le groupe avec succès !"
            );
            if (result.group?.id) {
                navigate(`/groups/${result.group.id}`);
            }
        } catch (err) {
            setInviteMessage(
                err?.message || "Impossible de rejoindre ce groupe."
            );
        } finally {
            setIsJoiningInline(false);
        }
    };

    const handleJoinModalSubmit = async (e) => {
        e.preventDefault();
        setModalInviteError("");
        setModalInviteSuccess("");

        const trimmed = modalInviteCode.trim();
        if (!trimmed) {
            setModalInviteError("Veuillez saisir un code d'invitation.");
            return;
        }

        setIsJoiningModal(true);
        try {
            const result = await joinGroupByCode(trimmed);
            setModalInviteSuccess(
                result.message || "Vous avez rejoint le groupe avec succès !"
            );
            if (result.group?.id) {
                setTimeout(() => {
                    setIsJoinModalOpen(false);
                    setModalInviteCode("");
                    setModalInviteSuccess("");
                    navigate(`/groups/${result.group.id}`);
                }, 700);
            }
        } catch (err) {
            setModalInviteError(
                err?.message || "Impossible de rejoindre ce groupe."
            );
        } finally {
            setIsJoiningModal(false);
        }
    };

    return (
        <AppLayout
            breadcrumb="Groupes"
            pageTitle="Mes groupes"
            searchValue={searchQuery}
            onSearchChange={(e) => setSearchQuery(e.target.value)}
        >
            <div className="groups-page">
                {/* Page Header */}
                <section className="groups-header">
                    <div>
                        <h1 className="groups-title">Mes groupes</h1>
                        <p className="groups-subtitle">
                            Gérez vos groupes et suivez votre solde dans chacun
                            d'eux.
                        </p>
                    </div>

                    <div className="groups-header-actions">
                        <Button
                            variant="outline"
                            onClick={() => {
                                setModalInviteError("");
                                setModalInviteSuccess("");
                                setIsJoinModalOpen(true);
                            }}
                        >
                            Rejoindre un groupe
                        </Button>
                        <Button
                            variant="secondary"
                            onClick={() => setIsCreateOpen(true)}
                        >
                            + Créer un groupe
                        </Button>
                    </div>
                </section>

                {/* Filter & Search Toolbar */}
                <section className="groups-toolbar">
                    <div className="groups-toolbar-left">
                        <SearchBar
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Rechercher un groupe..."
                        />

                        <div
                            className="groups-filter-pills"
                            role="tablist"
                            aria-label="Filtrer par catégorie"
                        >
                            {CATEGORIES.map((category) => {
                                const isActive = activeCategory === category;
                                const label =
                                    category === "Tous"
                                        ? `Tous (${groups.length})`
                                        : category;

                                return (
                                    <button
                                        key={category}
                                        type="button"
                                        role="tab"
                                        aria-selected={isActive}
                                        className={`groups-filter-pill ${
                                            isActive ? "is-active" : ""
                                        }`}
                                        onClick={() =>
                                            setActiveCategory(category)
                                        }
                                    >
                                        {label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="groups-sort-wrap">
                        <select
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value)}
                            className="groups-sort-select"
                            aria-label="Trier les groupes"
                        >
                            <option value="recent">
                                Trier : Activité récente
                            </option>
                            <option value="balance">Trier : Solde</option>
                            <option value="name">Trier : Nom (A-Z)</option>
                        </select>
                    </div>
                </section>

                {/* Groups Grid or Empty State */}
                {error && (
                    <p className="groups-join-note" role="alert">
                        {error}
                    </p>
                )}

                {isLoading && groups.length === 0 ? (
                    <Loading text="Chargement de vos groupes..." />
                ) : filteredGroups.length > 0 ? (
                    <section className="groups-grid">
                        {filteredGroups.map((group) => (
                            <GroupCard
                                key={group.id}
                                group={group}
                                onOpen={(selected) =>
                                    navigate(`/groups/${selected.id}`)
                                }
                            />
                        ))}
                    </section>
                ) : (
                    <section className="groups-empty-wrap">
                        <EmptyState
                            title={
                                searchQuery || activeCategory !== "Tous"
                                    ? "Aucun groupe trouvé"
                                    : "Aucun groupe pour le moment"
                            }
                            description={
                                searchQuery || activeCategory !== "Tous"
                                    ? "Essayez un autre mot-clé ou réinitialisez les filtres."
                                    : "Créez votre premier groupe pour commencer à partager vos dépenses."
                            }
                            action={
                                searchQuery || activeCategory !== "Tous" ? (
                                    <Button
                                        variant="outline"
                                        onClick={() => {
                                            setSearchQuery("");
                                            setActiveCategory("Tous");
                                        }}
                                    >
                                        Réinitialiser la recherche
                                    </Button>
                                ) : (
                                    <Button
                                        variant="secondary"
                                        onClick={() => setIsCreateOpen(true)}
                                    >
                                        + Créer un groupe
                                    </Button>
                                )
                            }
                        />
                    </section>
                )}

                {/* Bottom Action Cards */}
                <section className="groups-bottom-grid">
                    <article className="groups-join-card">
                        <div className="groups-join-icon">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="m21 2-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0 3 3L22 7l-3-3m-3.5 3.5L19 4" />
                            </svg>
                        </div>

                        <h2 className="groups-join-title">
                            Rejoindre avec un code d'invitation
                        </h2>
                        <p className="groups-join-desc">
                            Saisissez le code reçu par un membre pour rejoindre
                            le groupe.
                        </p>

                        <form
                            className="groups-join-form"
                            onSubmit={handleJoinSubmit}
                        >
                            <input
                                ref={inviteInputRef}
                                type="text"
                                value={inviteCode}
                                onChange={(e) => {
                                    setInviteCode(e.target.value);
                                    if (inviteMessage) setInviteMessage("");
                                }}
                                placeholder="COLOC-XXXXXX"
                                className="form-input"
                                aria-label="Code d'invitation"
                            />
                            <Button
                                variant="primary"
                                type="submit"
                                disabled={isJoiningInline}
                            >
                                {isJoiningInline ? "Vérification..." : "Rejoindre"}
                            </Button>
                        </form>

                        {inviteMessage && (
                            <p className="groups-join-note" role="alert">
                                {inviteMessage}
                            </p>
                        )}
                        {inviteSuccess && (
                            <p className="groups-join-note" role="status">
                                {inviteSuccess}
                            </p>
                        )}
                    </article>

                    <button
                        type="button"
                        className="groups-create-dashed"
                        onClick={() => setIsCreateOpen(true)}
                    >
                        <span className="groups-create-plus">+</span>
                        <strong className="groups-create-title">
                            Créer un nouveau groupe
                        </strong>
                        <span className="groups-create-sub">
                            Colocation, voyage, projet étudiant...
                        </span>
                    </button>
                </section>
            </div>

            <CreateGroupModal
                isOpen={isCreateOpen}
                onClose={() => setIsCreateOpen(false)}
                onCreateGroup={addGroup}
            />

            <Modal
                isOpen={isJoinModalOpen}
                onClose={() => !isJoiningModal && setIsJoinModalOpen(false)}
                title="Rejoindre un groupe"
            >
                <p className="create-group-subtitle">
                    Saisissez le code d'invitation reçu par un membre du groupe
                    (ex. COLOC-XXXXXX).
                </p>

                <form
                    className="create-group-form"
                    onSubmit={handleJoinModalSubmit}
                    noValidate
                >
                    <Input
                        label="Code d'invitation"
                        type="text"
                        name="inviteCode"
                        placeholder="COLOC-XXXXXX"
                        value={modalInviteCode}
                        onChange={(e) => {
                            setModalInviteCode(e.target.value);
                            if (modalInviteError) setModalInviteError("");
                        }}
                        error={modalInviteError}
                        required
                    />

                    {modalInviteSuccess && (
                        <p className="create-group-copy-feedback" role="status">
                            {modalInviteSuccess}
                        </p>
                    )}

                    <div className="create-group-actions">
                        <Button
                            variant="outline"
                            type="button"
                            onClick={() => setIsJoinModalOpen(false)}
                            disabled={isJoiningModal}
                        >
                            Annuler
                        </Button>
                        <Button
                            variant="primary"
                            type="submit"
                            disabled={isJoiningModal}
                        >
                            {isJoiningModal ? "Vérification..." : "Rejoindre"}
                        </Button>
                    </div>
                </form>
            </Modal>
        </AppLayout>
    );
}

export default Groups;

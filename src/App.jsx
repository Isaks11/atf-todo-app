import { useEffect, useState, useMemo } from "react";
import { supabase } from "./supabaseClient";
import {
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  LogOut,
  CheckCircle2,
  Circle,
  ListTodo,
  AlertCircle,
  Loader2,
  Menu,
} from "lucide-react";

export default function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [lists, setLists] = useState([]);
  const [items, setItems] = useState([]);
  const [selectedListId, setSelectedListId] = useState(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [appError, setAppError] = useState("");

  const [newListName, setNewListName] = useState("");
  const [editingListId, setEditingListId] = useState(null);
  const [editingListName, setEditingListName] = useState("");
  const [listToDelete, setListToDelete] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [newItemText, setNewItemText] = useState("");
  const [editingItemId, setEditingItemId] = useState(null);
  const [editingItemText, setEditingItemText] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (!session) {
        setLists([]);
        setItems([]);
        setSelectedListId(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user) {
      fetchData();
    }
  }, [session?.user?.id]);

  async function fetchData() {
    setDataLoading(true);
    setAppError("");
    try {
      const [
        { data: listsData, error: listsErr },
        { data: itemsData, error: itemsErr },
      ] = await Promise.all([
        supabase
          .from("lists")
          .select("*")
          .order("created_at", { ascending: true }),
        supabase
          .from("items")
          .select("*")
          .order("created_at", { ascending: true }),
      ]);

      if (listsErr) throw listsErr;
      if (itemsErr) throw itemsErr;

      setLists(listsData || []);
      setItems(itemsData || []);

      if (listsData && listsData.length > 0) {
        setSelectedListId((prev) =>
          listsData.some((l) => l.id === prev) ? prev : listsData[0].id,
        );
      } else {
        setSelectedListId(null);
      }
    } catch (err) {
      setAppError(err.message || "Failed to load your data. Please refresh.");
    } finally {
      setDataLoading(false);
    }
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthError("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setAuthError("Please enter both your email and password.");
      return;
    }
    if (authMode === "signup" && password.length < 6) {
      setAuthError("Password must be at least 6 characters long.");
      return;
    }

    setAuthSubmitting(true);
    try {
      if (authMode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
        });
        if (error) {
          if (error.message.toLowerCase().includes("already")) {
            setAuthError(
              "An account with this email already exists. Try logging in.",
            );
          } else {
            setAuthError(error.message);
          }
          return;
        }
        if (data?.user && !data?.session) {
          setAuthError(
            "Account created! Please check your email to confirm, then log in.",
          );
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) {
          setAuthError("Invalid email or password. Please try again.");
          return;
        }
      }
      setEmail("");
      setPassword("");
    } catch (err) {
      setAuthError(err.message || "Something went wrong. Please try again.");
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  async function handleCreateList(e) {
    e.preventDefault();
    const name = newListName.trim();
    if (!name) return;
    setAppError("");

    const { data, error } = await supabase
      .from("lists")
      .insert([{ name, user_id: session.user.id }])
      .select()
      .single();

    if (error) {
      setAppError(error.message || "Could not create list.");
      return;
    }

    setLists((prev) => [...prev, data]);
    setSelectedListId(data.id);
    setNewListName("");
    setSidebarOpen(false);
  }

  async function handleRenameList(listId) {
    const name = editingListName.trim();
    if (!name) {
      setEditingListId(null);
      return;
    }
    setAppError("");

    const { data, error } = await supabase
      .from("lists")
      .update({ name })
      .eq("id", listId)
      .select()
      .single();

    if (error) {
      setAppError(error.message || "Could not rename list.");
      return;
    }

    setLists((prev) => prev.map((l) => (l.id === listId ? data : l)));
    setEditingListId(null);
  }

  async function confirmDeleteList() {
    if (!listToDelete) return;
    setAppError("");

    const { error } = await supabase
      .from("lists")
      .delete()
      .eq("id", listToDelete.id);
    if (error) {
      setAppError(error.message || "Could not delete list.");
      return;
    }

    const updatedLists = lists.filter((l) => l.id !== listToDelete.id);
    setLists(updatedLists);
    setItems((prev) => prev.filter((item) => item.list_id !== listToDelete.id));
    if (selectedListId === listToDelete.id) {
      setSelectedListId(updatedLists[0]?.id || null);
    }
    setListToDelete(null);
  }

  async function handleAddItem(e) {
    e.preventDefault();
    const text = newItemText.trim();
    if (!text || !selectedListId) return;
    setAppError("");

    const { data, error } = await supabase
      .from("items")
      .insert([
        {
          list_id: selectedListId,
          user_id: session.user.id,
          text,
          is_done: false,
        },
      ])
      .select()
      .single();

    if (error) {
      setAppError(error.message || "Could not add item.");
      return;
    }

    setItems((prev) => [...prev, data]);
    setNewItemText("");
  }

  async function handleToggleItem(item) {
    setAppError("");
    const { data, error } = await supabase
      .from("items")
      .update({ is_done: !item.is_done })
      .eq("id", item.id)
      .select()
      .single();

    if (error) {
      setAppError(error.message || "Could not update item.");
      return;
    }

    setItems((prev) => prev.map((i) => (i.id === item.id ? data : i)));
  }

  async function handleSaveItemEdit(itemId) {
    const text = editingItemText.trim();
    if (!text) {
      setEditingItemId(null);
      return;
    }
    setAppError("");

    const { data, error } = await supabase
      .from("items")
      .update({ text })
      .eq("id", itemId)
      .select()
      .single();

    if (error) {
      setAppError(error.message || "Could not edit item.");
      return;
    }

    setItems((prev) => prev.map((i) => (i.id === itemId ? data : i)));
    setEditingItemId(null);
  }

  async function handleDeleteItem(itemId) {
    setAppError("");
    const { error } = await supabase.from("items").delete().eq("id", itemId);
    if (error) {
      setAppError(error.message || "Could not delete item.");
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== itemId));
  }

  const selectedList = lists.find((l) => l.id === selectedListId) || null;

  const openCountByList = useMemo(() => {
    const counts = {};
    items.forEach((item) => {
      if (!item.is_done) {
        counts[item.list_id] = (counts[item.list_id] || 0) + 1;
      }
    });
    return counts;
  }, [items]);

  const activeItems = useMemo(() => {
    if (!selectedListId) return [];
    const listItems = items.filter((i) => i.list_id === selectedListId);
    const filtered = listItems.filter((i) => {
      if (filter === "open") return !i.is_done;
      if (filter === "done") return i.is_done;
      return true;
    });
    return [...filtered].sort((a, b) => Number(a.is_done) - Number(b.is_done));
  }, [items, selectedListId, filter]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="w-6 h-6 animate-spin mr-2" />
        Loading...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-lg p-8">
          <div className="flex items-center justify-center gap-2 mb-6">
            <div className="bg-blue-600 text-white p-2 rounded-xl">
              <ListTodo className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">TaskPulse</h1>
          </div>

          <div className="flex rounded-lg bg-slate-100 p-1 mb-6">
            <button
              type="button"
              onClick={() => {
                setAuthMode("login");
                setAuthError("");
              }}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition ${
                authMode === "login"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode("signup");
                setAuthError("");
              }}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition ${
                authMode === "signup"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Sign up
            </button>
          </div>

          {authError && (
            <div className="mb-4 flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full flex items-center justify-center rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium py-2.5 text-sm transition"
            >
              {authSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : authMode === "login" ? (
                "Log in"
              ) : (
                "Create account"
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="md:hidden p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
            aria-label="Toggle lists menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="bg-blue-600 text-white p-1.5 rounded-lg">
              <ListTodo className="w-4 h-4" />
            </div>
            <span className="font-bold text-slate-900 text-lg">DailyTask</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden sm:inline text-sm text-slate-500">
            {session.user.email}
          </span>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 transition"
          >
            <LogOut className="w-4 h-4" />
            Log out
          </button>
        </div>
      </header>

      <div className="flex-1 flex relative max-w-6xl w-full mx-auto">
        <aside
          className={`${
            sidebarOpen
              ? "block absolute inset-y-0 left-0 z-30 shadow-xl"
              : "hidden"
          } md:block w-72 bg-white border-r border-slate-200 p-4 flex flex-col`}
        >
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
            Your Lists
          </h2>

          <form onSubmit={handleCreateList} className="flex gap-2 mb-4">
            <input
              type="text"
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder="New list name..."
              className="flex-1 min-w-0 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              className="bg-blue-600 hover:bg-blue-700 text-white p-1.5 rounded-lg shrink-0"
              aria-label="Create list"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>

          <div className="space-y-1 flex-1 overflow-y-auto">
            {lists.length === 0 ? (
              <p className="text-sm text-slate-400 py-4 text-center">
                No lists yet. Create one above!
              </p>
            ) : (
              lists.map((list) => {
                const isSelected = list.id === selectedListId;
                const openCount = openCountByList[list.id] || 0;

                return (
                  <div
                    key={list.id}
                    className={`group flex items-center justify-between rounded-lg px-2.5 py-2 cursor-pointer transition ${
                      isSelected
                        ? "bg-blue-50 text-blue-700 font-medium"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                    onClick={() => {
                      setSelectedListId(list.id);
                      setSidebarOpen(false);
                    }}
                  >
                    {editingListId === list.id ? (
                      <div
                        className="flex items-center gap-1 flex-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="text"
                          value={editingListName}
                          onChange={(e) => setEditingListName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleRenameList(list.id);
                            if (e.key === "Escape") setEditingListId(null);
                          }}
                          autoFocus
                          className="flex-1 min-w-0 rounded border border-blue-400 px-1.5 py-0.5 text-sm text-slate-900 bg-white focus:outline-none"
                        />
                        <button
                          onClick={() => handleRenameList(list.id)}
                          className="p-1 text-green-600 hover:bg-green-50 rounded"
                          aria-label="Save list name"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setEditingListId(null)}
                          className="p-1 text-slate-400 hover:bg-slate-200 rounded"
                          aria-label="Cancel rename"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="truncate flex-1 text-sm">
                          {list.name}
                        </span>
                        <div className="flex items-center gap-1 ml-2">
                          <span
                            className={`text-xs px-2 py-0.5 rounded-full ${
                              isSelected
                                ? "bg-blue-100 text-blue-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                            title={`${openCount} open items`}
                          >
                            {openCount}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingListId(list.id);
                              setEditingListName(list.name);
                            }}
                            className="p-1 text-slate-400 hover:text-slate-700 rounded opacity-0 group-hover:opacity-100 md:opacity-0 sm:opacity-100"
                            aria-label="Rename list"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setListToDelete(list);
                            }}
                            className="p-1 text-slate-400 hover:text-red-600 rounded opacity-0 group-hover:opacity-100 md:opacity-0 sm:opacity-100"
                            aria-label="Delete list"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>

        <main className="flex-1 p-4 sm:p-6 md:p-8">
          {appError && (
            <div className="mb-4 flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{appError}</span>
              <button
                onClick={() => setAppError("")}
                className="ml-auto text-red-500 hover:text-red-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {dataLoading ? (
            <div className="flex items-center justify-center py-16 text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin mr-2" />
              Loading your lists...
            </div>
          ) : !selectedList ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
              <ListTodo className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="text-lg font-medium text-slate-800 mb-1">
                No list selected
              </h3>
              <p className="text-sm text-slate-500">
                Create a new list in the sidebar to start tracking tasks.
              </p>
            </div>
          ) : (
            <div className="max-w-2xl mx-auto">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">
                    {selectedList.name}
                  </h1>
                  <p className="text-sm text-slate-500">
                    {openCountByList[selectedList.id] || 0} open item
                    {(openCountByList[selectedList.id] || 0) === 1 ? "" : "s"}
                  </p>
                </div>

                <div className="flex rounded-lg bg-slate-200/70 p-1 text-xs font-medium">
                  {["all", "open", "done"].map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setFilter(tab)}
                      className={`px-3 py-1.5 rounded-md capitalize transition ${
                        filter === tab
                          ? "bg-white text-slate-900 shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleAddItem} className="flex gap-2 mb-6">
                <input
                  type="text"
                  value={newItemText}
                  onChange={(e) => setNewItemText(e.target.value)}
                  placeholder="Add a new item..."
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <button
                  type="submit"
                  className="flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 text-sm font-medium shadow-sm transition"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
              </form>

              <div className="space-y-2">
                {activeItems.length === 0 ? (
                  <p className="text-center text-sm text-slate-400 py-10 bg-white rounded-xl border border-slate-200">
                    No {filter !== "all" ? filter : ""} items in this list yet.
                  </p>
                ) : (
                  activeItems.map((item) => (
                    <div
                      key={item.id}
                      className={`group flex items-center gap-3 rounded-xl border px-4 py-3 transition ${
                        item.is_done
                          ? "bg-slate-50 border-slate-200 opacity-75"
                          : "bg-white border-slate-200 shadow-sm"
                      }`}
                    >
                      <button
                        onClick={() => handleToggleItem(item)}
                        className="shrink-0 text-slate-400 hover:text-blue-600 transition"
                        aria-label={
                          item.is_done ? "Mark as not done" : "Mark as done"
                        }
                      >
                        {item.is_done ? (
                          <CheckCircle2 className="w-5 h-5 text-green-600" />
                        ) : (
                          <Circle className="w-5 h-5" />
                        )}
                      </button>

                      {editingItemId === item.id ? (
                        <div className="flex-1 flex items-center gap-2">
                          <input
                            type="text"
                            value={editingItemText}
                            onChange={(e) => setEditingItemText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter")
                                handleSaveItemEdit(item.id);
                              if (e.key === "Escape") setEditingItemId(null);
                            }}
                            autoFocus
                            className="flex-1 rounded border border-blue-400 px-2 py-1 text-sm focus:outline-none"
                          />
                          <button
                            onClick={() => handleSaveItemEdit(item.id)}
                            className="p-1.5 text-green-600 hover:bg-green-50 rounded"
                            aria-label="Save item"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setEditingItemId(null)}
                            className="p-1.5 text-slate-400 hover:bg-slate-100 rounded"
                            aria-label="Cancel edit"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <span
                            className={`flex-1 text-sm break-words ${
                              item.is_done
                                ? "line-through text-slate-400"
                                : "text-slate-800"
                            }`}
                          >
                            {item.text}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => {
                                setEditingItemId(item.id);
                                setEditingItemText(item.text);
                              }}
                              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded"
                              aria-label="Edit item"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteItem(item.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded"
                              aria-label="Delete item"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {listToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900 mb-2">
              Delete "{listToDelete.name}"?
            </h3>
            <p className="text-sm text-slate-600 mb-6">
              This will permanently delete this list and all of its items. This
              action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setListToDelete(null)}
                className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                onClick={confirmDeleteList}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-red-600 hover:bg-red-700 text-white"
              >
                Delete list
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

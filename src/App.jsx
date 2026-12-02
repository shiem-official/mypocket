
import { useEffect, useState } from "react";
import Auth from "./components/Auth";
import { supabase } from "./lib/supabase";
import {
  Wallet,
  LayoutDashboard,
  History,
  Target,
  Settings,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Plus,
  ArrowUpRight,
  Bell,
  ChevronRight,
  Menu,
  X,
  House,
  Utensils,
  Bus,
  ShoppingBag,
  CalendarDays,
} from "lucide-react";

const formatMoney = (value) =>
  `৳${Number(value || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const getDhakaMonth = (date) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date(date));

  const year = parts.find((part) => part.type === "year").value;
  const month = parts.find((part) => part.type === "month").value;

  return `${year}-${month}`;
};

const getCurrentDhakaMonth = () => getDhakaMonth(new Date());

const mapTransaction = (data) => {
  const transaction = Array.isArray(data) ? data[0] : data;

  if (!transaction) {
    throw new Error("Transaction was not returned by the database.");
  }

  return {
    id: transaction.id,
    type: transaction.type,
    amount: Number(transaction.amount),
    category: transaction.category,
    name: transaction.name,
    fundId: transaction.fund_id,
    date: transaction.created_at,
  };
};

const categories = [
  { name: "House Rent", icon: House },
  { name: "Transport", icon: Bus },
  { name: "Food", icon: Utensils },
  { name: "Others", icon: ShoppingBag },
];

const navItems = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "History", icon: History },
  { name: "Savings Goals", icon: Target },
  { name: "Settings", icon: Settings },
];

function App() {
  // Authentication
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(true);

  // Data
  const [transactions, setTransactions] = useState([]);
  const [funds, setFunds] = useState([]);

  // Navigation
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [historyFilter, setHistoryFilter] = useState("All");
  const [selectedMonth, setSelectedMonth] = useState(getCurrentDhakaMonth());
  const [menuOpen, setMenuOpen] = useState(false);

  // Transaction modal
  const [modal, setModal] = useState(null);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("House Rent");
  const [savingTransaction, setSavingTransaction] = useState(false);

  // Fund creation
  const [fundName, setFundName] = useState("");
  const [fundTarget, setFundTarget] = useState("");
  const [showFundModal, setShowFundModal] = useState(false);
  const [savingFund, setSavingFund] = useState(false);

  // Savings deposit
  const [savingsAmount, setSavingsAmount] = useState("");
  const [selectedFund, setSelectedFund] = useState(null);
  const [savingDeposit, setSavingDeposit] = useState(false);

  // Savings withdrawal
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [showWithdrawConfirm, setShowWithdrawConfirm] = useState(false);
  const [withdrawSuccess, setWithdrawSuccess] = useState(false);
  const [selectedWithdrawFund, setSelectedWithdrawFund] = useState(null);
  const [savingWithdrawal, setSavingWithdrawal] = useState(false);

  // Edit transaction
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [editAmount, setEditAmount] = useState("");
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Edit fund
  const [editingFund, setEditingFund] = useState(null);
  const [editFundName, setEditFundName] = useState("");
  const [editFundTarget, setEditFundTarget] = useState("");
  const [savingFundEdit, setSavingFundEdit] = useState(false);

  // Initialize authentication and listen for auth changes
  useEffect(() => {
    let mounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;

      setSession(nextSession);
      setAuthLoading(false);
    });

    const initializeSession = async () => {
      try {
        const {
          data: { session: initialSession },
          error,
        } = await supabase.auth.getSession();

        if (error) throw error;

        if (mounted) {
          setSession((currentSession) => currentSession ?? initialSession);
          setAuthLoading(false);
        }
      } catch (error) {
        console.error("Session initialization error:", error);

        if (mounted) {
          setSession(null);
          setAuthLoading(false);
        }
      }
    };

    initializeSession();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Load user data
  useEffect(() => {
    let mounted = true;

    const loadUserData = async () => {
      if (!session) {
        setTransactions([]);
        setFunds([]);
        setDataLoading(false);
        return;
      }

      setDataLoading(true);

      try {
        const [fundsResult, transactionsResult] = await Promise.all([
          supabase
            .from("funds")
            .select("*")
            .eq("user_id", session.user.id)
            .order("created_at", { ascending: true }),

          supabase
            .from("transactions")
            .select("*")
            .eq("user_id", session.user.id)
            .order("created_at", { ascending: false }),
        ]);

        if (fundsResult.error) throw fundsResult.error;
        if (transactionsResult.error) throw transactionsResult.error;

        if (!mounted) return;

        setFunds(
          (fundsResult.data || []).map((fund) => ({
            id: fund.id,
            name: fund.name,
            target: Number(fund.target),
            createdAt: fund.created_at,
          }))
        );

        setTransactions(
          (transactionsResult.data || []).map((transaction) =>
            mapTransaction(transaction)
          )
        );
      } catch (error) {
        console.error("Failed to load MyPocket data:", error);

        if (mounted) {
          alert("Unable to load your financial data. Please refresh.");
        }
      } finally {
        if (mounted) setDataLoading(false);
      }
    };

    loadUserData();

    return () => {
      mounted = false;
    };
  }, [session]);

  // Financial calculations
  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + t.amount, 0);

  const totalSavings = transactions
    .filter(
      (t) => t.type === "savings_add" || t.type === "savings_withdraw"
    )
    .reduce(
      (sum, t) =>
        sum + (t.type === "savings_add" ? t.amount : -t.amount),
      0
    );

  const balance = totalIncome - totalExpense - totalSavings;
  const totalOwnedMoney = balance + totalSavings;

  const getFundBalance = (fundId, excludedTransactionId = null) =>
    transactions
      .filter(
        (t) =>
          t.fundId === fundId && t.id !== excludedTransactionId
      )
      .reduce((sum, t) => {
        if (t.type === "savings_add") return sum + t.amount;
        if (t.type === "savings_withdraw") return sum - t.amount;
        return sum;
      }, 0);

  // Calculate available balance if a transaction is changed or removed
  const getBalanceWithoutTransaction = (transactionId) => {
    const remaining = transactions.filter((t) => t.id !== transactionId);

    const income = remaining
      .filter((t) => t.type === "income")
      .reduce((sum, t) => sum + t.amount, 0);

    const expenses = remaining
      .filter((t) => t.type === "expense")
      .reduce((sum, t) => sum + t.amount, 0);

    const savings = remaining.reduce((sum, t) => {
      if (t.type === "savings_add") return sum + t.amount;
      if (t.type === "savings_withdraw") return sum - t.amount;
      return sum;
    }, 0);

    return income - expenses - savings;
  };

  const openModal = (type) => {
    setModal(type);
    setAmount("");
    setDescription("");
    setCategory("House Rent");
  };

  const closeModal = () => {
    if (savingTransaction) return;
    setModal(null);
  };

  // Add income or expense
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (savingTransaction || !session) return;

    const value = Number(amount);

    if (!Number.isFinite(value) || value <= 0) {
      alert("Please enter a valid amount.");
      return;
    }

    if (modal === "expense" && value > balance) {
      alert("Insufficient available balance!");
      return;
    }

    setSavingTransaction(true);

    try {
      const { data, error } = await supabase
        .from("transactions")
        .insert({
          user_id: session.user.id,
          type: modal,
          amount: value,
          category: modal === "income" ? "Income" : category,
          name:
            description.trim() ||
            (modal === "income" ? "Added Balance" : category),
          fund_id: null,
        })
        .select()
        .single();

      if (error) throw error;

      setTransactions((previous) => [
        mapTransaction(data),
        ...previous,
      ]);

      setModal(null);
    } catch (error) {
      console.error("Transaction error:", error);
      alert(error.message || "Failed to save transaction.");
    } finally {
      setSavingTransaction(false);
    }
  };

  // Create savings fund
  const handleCreateFund = async (e) => {
    e.preventDefault();

    if (savingFund || !session) return;

    const name = fundName.trim();
    const target = Number(fundTarget);

    if (!name) {
      alert("Please enter a fund name.");
      return;
    }

    if (!Number.isFinite(target) || target <= 0) {
      alert("Please enter a valid target amount.");
      return;
    }

    if (
      funds.some(
        (fund) => fund.name.toLowerCase() === name.toLowerCase()
      )
    ) {
      alert("A fund with this name already exists.");
      return;
    }

    setSavingFund(true);

    try {
      const { data, error } = await supabase
        .from("funds")
        .insert({
          user_id: session.user.id,
          name,
          target,
        })
        .select()
        .single();

      if (error) throw error;

      setFunds((previous) => [
        ...previous,
        {
          id: data.id,
          name: data.name,
          target: Number(data.target),
          createdAt: data.created_at,
        },
      ]);

      setFundName("");
      setFundTarget("");
      setShowFundModal(false);
    } catch (error) {
      console.error("Fund creation error:", error);

      if (error.code === "23505") {
        alert("A fund with this name already exists.");
      } else {
        alert(error.message || "Failed to create savings fund.");
      }
    } finally {
      setSavingFund(false);
    }
  };

  // Edit fund
  const openEditFund = (fund) => {
    setEditingFund(fund);
    setEditFundName(fund.name);
    setEditFundTarget(String(fund.target));
  };

  const closeEditFund = () => {
    if (savingFundEdit) return;

    setEditingFund(null);
    setEditFundName("");
    setEditFundTarget("");
  };

  const handleUpdateFund = async (e) => {
    e.preventDefault();

    if (!editingFund || savingFundEdit || !session) return;

    const name = editFundName.trim();
    const target = Number(editFundTarget);

    if (!name) {
      alert("Please enter a fund name.");
      return;
    }

    if (!Number.isFinite(target) || target <= 0) {
      alert("Please enter a valid target amount.");
      return;
    }

    if (
      funds.some(
        (fund) =>
          fund.id !== editingFund.id &&
          fund.name.toLowerCase() === name.toLowerCase()
      )
    ) {
      alert("A fund with this name already exists.");
      return;
    }

    setSavingFundEdit(true);

    try {
      const { data, error } = await supabase
        .from("funds")
        .update({ name, target })
        .eq("id", editingFund.id)
        .eq("user_id", session.user.id)
        .select()
        .single();

      if (error) throw error;

      setFunds((previous) =>
        previous.map((fund) =>
          fund.id === editingFund.id
            ? {
                ...fund,
                name: data.name,
                target: Number(data.target),
              }
            : fund
        )
      );

      setEditingFund(null);
      setEditFundName("");
      setEditFundTarget("");
    } catch (error) {
      console.error("Fund update error:", error);

      if (error.code === "23505") {
        alert("A fund with this name already exists.");
      } else {
        alert(error.message || "Failed to update fund.");
      }
    } finally {
      setSavingFundEdit(false);
    }
  };

  // Delete fund
  const handleDeleteFund = async (fund) => {
    const fundBalance = getFundBalance(fund.id);

    const hasTransactions = transactions.some(
      (transaction) => transaction.fundId === fund.id
    );

    if (fundBalance !== 0 || hasTransactions) {
      alert("This fund has transaction history. You cannot delete it.");
      return;
    }

    const confirmed = window.confirm(
      `Delete "${fund.name}"? This action cannot be undone.`
    );

    if (!confirmed || !session) return;

    try {
      const { error } = await supabase
        .from("funds")
        .delete()
        .eq("id", fund.id)
        .eq("user_id", session.user.id);

      if (error) throw error;

      setFunds((previous) =>
        previous.filter((item) => item.id !== fund.id)
      );
    } catch (error) {
      console.error("Fund deletion error:", error);
      alert(error.message || "Failed to delete fund.");
    }
  };

  // Savings deposit
  const openSavingsModal = (fund) => {
    setSelectedFund(fund);
    setSavingsAmount("");
  };

  const closeSavingsModal = () => {
    if (savingDeposit) return;

    setSelectedFund(null);
    setSavingsAmount("");
  };

  const handleAddSavings = async (e) => {
    e.preventDefault();

    if (savingDeposit || !session || !selectedFund) return;

    const value = Number(savingsAmount);

    if (!Number.isFinite(value) || value <= 0) {
      alert("Please enter a valid amount.");
      return;
    }

    if (value > balance) {
      alert("Insufficient available balance!");
      return;
    }

    setSavingDeposit(true);

    try {
      const { data, error } = await supabase
        .from("transactions")
        .insert({
          user_id: session.user.id,
          type: "savings_add",
          amount: value,
          category: "Savings",
          name: `Added to ${selectedFund.name}`,
          fund_id: selectedFund.id,
        })
        .select()
        .single();

      if (error) throw error;

      setTransactions((previous) => [
        mapTransaction(data),
        ...previous,
      ]);

      setSelectedFund(null);
      setSavingsAmount("");
    } catch (error) {
      console.error("Savings deposit error:", error);
      alert(error.message || "Failed to deposit savings.");
    } finally {
      setSavingDeposit(false);
    }
  };

  // Savings withdrawal
  const openWithdrawModal = (fund) => {
    setSelectedWithdrawFund(fund);
    setWithdrawAmount("");
    setShowWithdrawConfirm(false);
    setWithdrawSuccess(false);
  };

  const closeWithdrawModal = () => {
    if (savingWithdrawal) return;

    setSelectedWithdrawFund(null);
    setWithdrawAmount("");
    setShowWithdrawConfirm(false);
    setWithdrawSuccess(false);
  };

  const handleWithdrawRequest = (e) => {
    e.preventDefault();

    if (!selectedWithdrawFund) return;

    const value = Number(withdrawAmount);

    if (!Number.isFinite(value) || value <= 0) {
      alert("Please enter a valid amount.");
      return;
    }

    if (value > getFundBalance(selectedWithdrawFund.id)) {
      alert("Insufficient savings in this fund!");
      return;
    }

    setShowWithdrawConfirm(true);
  };

  const confirmWithdrawal = async () => {
    if (savingWithdrawal || !session || !selectedWithdrawFund) return;

    const value = Number(withdrawAmount);

    if (!Number.isFinite(value) || value <= 0) return;

    if (value > getFundBalance(selectedWithdrawFund.id)) {
      alert("Insufficient savings in this fund!");
      setShowWithdrawConfirm(false);
      return;
    }

    setSavingWithdrawal(true);

    try {
      const { data, error } = await supabase
        .from("transactions")
        .insert({
          user_id: session.user.id,
          type: "savings_withdraw",
          amount: value,
          category: "Savings Withdrawal",
          name: `Withdrawn from ${selectedWithdrawFund.name}`,
          fund_id: selectedWithdrawFund.id,
        })
        .select()
        .single();

      if (error) throw error;

      setTransactions((previous) => [
        mapTransaction(data),
        ...previous,
      ]);

      setShowWithdrawConfirm(false);
      setWithdrawSuccess(true);
    } catch (error) {
      console.error("Savings withdrawal error:", error);
      alert(error.message || "Failed to withdraw savings.");
    } finally {
      setSavingWithdrawal(false);
    }
  };

  // Edit transaction
  const openEditTransaction = (transaction) => {
    setEditingTransaction(transaction);
    setEditAmount(String(transaction.amount));
    setEditName(transaction.name);
    setEditCategory(transaction.category);
  };

  const closeEditTransaction = () => {
    if (savingEdit) return;

    setEditingTransaction(null);
    setEditAmount("");
    setEditName("");
    setEditCategory("");
  };

  const handleUpdateTransaction = async (e) => {
    e.preventDefault();

    if (!editingTransaction || savingEdit || !session) return;

    const value = Number(editAmount);
    const name = editName.trim();
    const updatedCategory = editCategory.trim();

    if (!Number.isFinite(value) || value <= 0) {
      alert("Please enter a valid amount.");
      return;
    }

    if (!name || !updatedCategory) {
      alert("Description and category are required.");
      return;
    }

    const original = editingTransaction;
    const difference = value - original.amount;

    // Editing an expense must not make the available balance negative.
    if (original.type === "expense" && difference > balance) {
      alert("Insufficient available balance for this change!");
      return;
    }

    // Editing income must not make the available balance negative.
    if (
      original.type === "income" &&
      getBalanceWithoutTransaction(original.id) + value <
        -0.000001
    ) {
      alert(
        "This change would make your available balance negative. Reduce expenses or savings first."
      );
      return;
    }

    // Editing a savings deposit must not exceed available balance.
    if (original.type === "savings_add" && difference > balance) {
      alert("Insufficient available balance for this change!");
      return;
    }

    // Editing a deposit must not make its fund balance negative.
    if (
      original.type === "savings_add" &&
      getFundBalance(original.fundId, original.id) + value <
        -0.000001
    ) {
      alert(
        "This change would make the savings fund balance negative. Adjust its withdrawals first."
      );
      return;
    }

    // Editing a withdrawal must not exceed the fund balance.
    if (
      original.type === "savings_withdraw" &&
      value >
        getFundBalance(original.fundId, original.id)
    ) {
      alert("Insufficient savings in this fund!");
      return;
    }

    setSavingEdit(true);

    try {
      const { data, error } = await supabase
        .from("transactions")
        .update({
          amount: value,
          name,
          category: updatedCategory,
        })
        .eq("id", original.id)
        .eq("user_id", session.user.id)
        .select()
        .single();

      if (error) throw error;

      const updatedTransaction = mapTransaction(data);

      setTransactions((previous) =>
        previous.map((item) =>
          item.id === updatedTransaction.id
            ? updatedTransaction
            : item
        )
      );

      setEditingTransaction(null);
      setEditAmount("");
      setEditName("");
      setEditCategory("");
    } catch (error) {
      console.error("Transaction update error:", error);
      alert(error.message || "Failed to update transaction.");
    } finally {
      setSavingEdit(false);
    }
  };

  // Delete transaction
  const handleDeleteTransaction = async (transaction) => {
    if (!session) return;

    // Removing an income must not leave the account with a negative balance.
    if (
      transaction.type === "income" &&
      getBalanceWithoutTransaction(transaction.id) < -0.000001
    ) {
      alert(
        "You cannot delete this income because existing expenses or savings depend on it."
      );
      return;
    }

    // Removing a savings deposit must not leave its fund negative.
    if (
      transaction.type === "savings_add" &&
      getFundBalance(transaction.fundId, transaction.id) < -0.000001
    ) {
      alert(
        "You cannot delete this deposit because withdrawals have already used this money."
      );
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete "${transaction.name}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      const { data, error } = await supabase
        .from("transactions")
        .delete()
        .eq("id", transaction.id)
        .eq("user_id", session.user.id)
        .select("id")
        .single();

      if (error) throw error;

      if (!data) {
        throw new Error("Transaction could not be deleted.");
      }

      setTransactions((previous) =>
        previous.filter((item) => item.id !== transaction.id)
      );
    } catch (error) {
      console.error("Transaction deletion error:", error);
      alert(error.message || "Failed to delete transaction.");
    }
  };

  // Transaction display helpers
  const getIcon = (transaction) => {
    if (transaction.type === "income") return TrendingUp;

    if (
      transaction.type === "savings_add" ||
      transaction.type === "savings_withdraw"
    ) {
      return PiggyBank;
    }

    return (
      categories.find((c) => c.name === transaction.category)?.icon ||
      ShoppingBag
    );
  };

  const getTransactionColor = (type) => {
    switch (type) {
      case "income":
        return "text-emerald-400";
      case "expense":
        return "text-red-400";
      case "savings_add":
      case "savings_withdraw":
        return "text-purple-400";
      default:
        return "text-gray-400";
    }
  };

  const getTransactionBg = (type) => {
    switch (type) {
      case "income":
        return "bg-emerald-500/10";
      case "expense":
        return "bg-red-500/10";
      case "savings_add":
      case "savings_withdraw":
        return "bg-purple-500/10";
      default:
        return "bg-white/5";
    }
  };

  const getTransactionSign = (type) =>
    type === "income" || type === "savings_withdraw" ? "+" : "-";

  const getTransactionLabel = (type) => {
    switch (type) {
      case "income":
        return "Income";
      case "expense":
        return "Expense";
      case "savings_add":
        return "Savings Deposit";
      case "savings_withdraw":
        return "Savings Withdrawal";
      default:
        return "Transaction";
    }
  };

  const getDate = (date) =>
    new Date(date).toLocaleString("en-BD", {
      timeZone: "Asia/Dhaka",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });

  const recentTransactions = transactions.slice(0, 6);

  // History filters use Bangladesh local calendar months.
  const filteredTransactions = transactions.filter((item) => {
    const matchesCategory =
      historyFilter === "All" ||
      (historyFilter === "Added Balance" && item.type === "income") ||
      (historyFilter === "Expense" && item.type === "expense") ||
      (historyFilter === "Savings" &&
        (item.type === "savings_add" ||
          item.type === "savings_withdraw"));

    const transactionMonth = getDhakaMonth(item.date);

    const matchesMonth =
      selectedMonth === "all" ||
      transactionMonth === selectedMonth;

    return matchesCategory && matchesMonth;
  });

  const monthlyTransactions = transactions.filter((item) => {
    if (selectedMonth === "all") return true;
    return getDhakaMonth(item.date) === selectedMonth;
  });

  const monthlyIncome = monthlyTransactions
    .filter((item) => item.type === "income")
    .reduce((sum, item) => sum + item.amount, 0);

  const monthlyExpense = monthlyTransactions
    .filter((item) => item.type === "expense")
    .reduce((sum, item) => sum + item.amount, 0);

  const monthlySavings = monthlyTransactions.reduce((sum, item) => {
    if (item.type === "savings_add") return sum + item.amount;
    if (item.type === "savings_withdraw") return sum - item.amount;
    return sum;
  }, 0);

  const availableMonths = [
    ...new Set(transactions.map((item) => getDhakaMonth(item.date))),
  ].sort().reverse();

  if (authLoading || (session && dataLoading)) {
    return (
      <div className="min-h-screen bg-[#080B14] flex items-center justify-center">
        <div className="text-emerald-400 font-semibold animate-pulse">
          Loading MyPocket...
        </div>
      </div>
    );
  }

  if (!session) {
    return <Auth />;
  }

  return (
    <div className="min-h-screen bg-[#080B14] text-white">
      {/* Background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 left-1/3 w-96 h-96 bg-purple-600/10 blur-[130px] rounded-full" />
        <div className="absolute top-1/2 -right-40 w-96 h-96 bg-emerald-500/10 blur-[130px] rounded-full" />
      </div>

      <div className="relative flex min-h-screen">
        {/* Sidebar */}
        <aside
          className={`fixed lg:sticky top-0 z-40 h-screen w-64 border-r border-white/[0.07] bg-[#0B0F1B]/95 backdrop-blur-xl p-6 flex flex-col transition-transform ${
            menuOpen
              ? "translate-x-0"
              : "-translate-x-full lg:translate-x-0"
          }`}
        >
          <div className="flex items-center gap-3 mb-12">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-400 to-green-600 flex items-center justify-center">
              <Wallet size={23} className="text-black" />
            </div>
            <div>
              <h1 className="text-xl font-bold">
                My<span className="text-emerald-400">Pocket</span>
              </h1>
              <p className="text-[10px] text-gray-500 tracking-[3px] uppercase">
                Personal Finance
              </p>
            </div>
          </div>

          <p className="text-[10px] uppercase tracking-[2px] text-gray-600 mb-4 px-3">
            Menu
          </p>

          <nav className="space-y-2">
            {navItems.map(({ name, icon: Icon }) => (
              <button
                key={name}
                onClick={() => {
                  setActiveTab(name);
                  setMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition ${
                  activeTab === name
                    ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/10"
                    : "text-gray-500 hover:text-white hover:bg-white/5"
                }`}
              >
                <Icon size={19} />
                {name}
                {activeTab === name && (
                  <ChevronRight size={16} className="ml-auto" />
                )}
              </button>
            ))}
          </nav>

          <div className="mt-auto rounded-2xl border border-purple-500/20 bg-purple-500/[0.06] p-4">
            <div className="flex items-center gap-2 text-purple-300 mb-2">
              <Target size={17} />
              <span className="text-xs font-semibold">
                Savings motivation
              </span>
            </div>
            <p className="text-xs text-gray-400 leading-relaxed">
              Small savings today, bigger dreams tomorrow.
            </p>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center font-bold">
              S
            </div>
            <div>
              <p className="text-sm font-medium">My Account</p>
              <p className="text-xs text-gray-500">Personal Wallet</p>
            </div>
          </div>
        </aside>

        {menuOpen && (
          <div
            onClick={() => setMenuOpen(false)}
            className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          />
        )}

        {/* Main */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-10 py-6 pb-28 lg:pb-10">
          {/* Header */}
          <header className="flex items-center justify-between mb-9">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="lg:hidden p-2 rounded-xl bg-white/5"
              >
                <Menu size={21} />
              </button>
              <div>
                <p className="text-gray-500 text-xs sm:text-sm">
                  Welcome back 👋
                </p>
                <h2 className="text-xl sm:text-2xl font-bold mt-1">
                  {activeTab}
                </h2>
              </div>
            </div>
            <button className="relative w-11 h-11 rounded-xl border border-white/10 bg-white/[0.03] flex items-center justify-center text-gray-400">
              <Bell size={19} />
            </button>
          </header>

          {/* Dashboard */}
          {activeTab === "Dashboard" && (
            <>
              <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#172C2B] via-[#10221F] to-[#17132B] p-6 sm:p-8 mb-6">
                <div className="absolute -right-10 -top-20 w-64 h-64 rounded-full bg-emerald-400/10 blur-[80px]" />
                <div className="relative">
                  <div className="flex items-center gap-2 text-gray-400 text-sm mb-4">
                    <Wallet size={17} /> Available Balance
                  </div>
                  <h3 className="text-4xl sm:text-5xl font-bold tracking-tight break-all">
                    {formatMoney(balance)}
                  </h3>
                  <p className="text-xs text-gray-500 mt-3">
                    Your money, your control.
                  </p>

                  <div className="flex flex-wrap gap-3 mt-7">
                    <button
                      onClick={() => openModal("income")}
                      className="flex items-center gap-2 bg-emerald-400 hover:bg-emerald-300 text-black font-semibold text-sm px-5 py-3 rounded-xl transition"
                    >
                      <Plus size={18} /> Add Balance
                    </button>
                    <button
                      onClick={() => openModal("expense")}
                      className="flex items-center gap-2 border border-white/15 bg-white/5 hover:bg-white/10 text-white text-sm px-5 py-3 rounded-xl transition"
                    >
                      <ArrowUpRight size={18} /> Add Expense
                    </button>
                  </div>
                </div>
              </section>

              {/* Statistics */}
              <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
                {[
                  {
                    title: "Total Income",
                    amount: totalIncome,
                    icon: TrendingUp,
                    color: "text-emerald-400",
                    bg: "bg-emerald-400/10",
                  },
                  {
                    title: "Total Expenses",
                    amount: totalExpense,
                    icon: TrendingDown,
                    color: "text-red-400",
                    bg: "bg-red-400/10",
                  },
                  {
                    title: "Total Savings",
                    amount: totalSavings,
                    icon: PiggyBank,
                    color: "text-purple-400",
                    bg: "bg-purple-400/10",
                  },
                  {
                    title: "Total Owned",
                    amount: totalOwnedMoney,
                    icon: Wallet,
                    color: "text-blue-400",
                    bg: "bg-blue-400/10",
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-5"
                  >
                    <div className="flex justify-between items-center mb-5">
                      <span className="text-sm text-gray-400">
                        {item.title}
                      </span>
                      <div
                        className={`w-10 h-10 rounded-xl ${item.bg} ${item.color} flex items-center justify-center`}
                      >
                        <item.icon size={20} />
                      </div>
                    </div>
                    <h3 className="text-2xl font-bold break-all">
                      {formatMoney(item.amount)}
                    </h3>
                  </div>
                ))}
              </section>

              {/* Recent activity */}
              <section className="rounded-2xl border border-white/[0.07] bg-white/[0.025] overflow-hidden">
                <div className="flex items-center justify-between p-5 border-b border-white/[0.06]">
                  <div>
                    <h3 className="font-semibold">Recent Activity</h3>
                    <p className="text-xs text-gray-500 mt-1">
                      Your latest transactions
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveTab("History")}
                    className="text-xs text-emerald-400 flex items-center gap-1"
                  >
                    View all <ChevronRight size={15} />
                  </button>
                </div>

                {recentTransactions.length === 0 ? (
                  <div className="py-16 text-center">
                    <Wallet
                      size={35}
                      className="mx-auto text-gray-600 mb-3"
                    />
                    <p className="text-gray-400 text-sm">
                      No transactions yet
                    </p>
                    <p className="text-gray-600 text-xs mt-1">
                      Add your first income to get started.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.05]">
                    {recentTransactions.map((item) => {
                      const Icon = getIcon(item);

                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 p-4 sm:px-5 hover:bg-white/[0.025]"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center ${getTransactionBg(
                                item.type
                              )} ${getTransactionColor(item.type)}`}
                            >
                              <Icon size={19} />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-medium truncate">
                                {item.name}
                              </p>
                              <p className="text-xs text-gray-500 mt-1">
                                {getDate(item.date)} · {item.category}
                              </p>
                            </div>
                          </div>
                          <p
                            className={`text-sm font-semibold whitespace-nowrap ${getTransactionColor(
                              item.type
                            )}`}
                          >
                            {getTransactionSign(item.type)}
                            {formatMoney(item.amount)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}

          {/* History */}
          {activeTab === "History" && (
            <section className="space-y-6">
              {/* Monthly Overview */}
              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <div>
                    <h3 className="font-semibold text-lg">
                      Monthly Overview
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">
                      Track your financial activity
                    </p>
                  </div>

                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="rounded-xl border border-white/10 bg-[#111725] text-white text-sm px-4 py-3 outline-none focus:border-emerald-400/50"
                  >
                    <option value="all">All Time</option>
                    {availableMonths.map((month) => (
                      <option key={month} value={month}>
                        {new Date(`${month}-01T00:00:00`).toLocaleDateString(
                          "en-US",
                          { month: "long", year: "numeric" }
                        )}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl bg-emerald-500/[0.07] border border-emerald-500/10 p-4">
                    <p className="text-xs text-gray-400">Added Balance</p>
                    <p className="text-xl font-bold text-emerald-400 mt-2 break-all">
                      {formatMoney(monthlyIncome)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-red-500/[0.07] border border-red-500/10 p-4">
                    <p className="text-xs text-gray-400">Total Expenses</p>
                    <p className="text-xl font-bold text-red-400 mt-2 break-all">
                      {formatMoney(monthlyExpense)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-purple-500/[0.07] border border-purple-500/10 p-4">
                    <p className="text-xs text-gray-400">Net Savings</p>
                    <p className="text-xl font-bold text-purple-400 mt-2 break-all">
                      {formatMoney(monthlySavings)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Transaction History */}
              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] overflow-hidden">
                <div className="p-5 border-b border-white/[0.06]">
                  <h3 className="font-semibold text-lg">
                    Transaction History
                  </h3>
                  <p className="text-xs text-gray-500 mt-1">
                    {filteredTransactions.length} transactions found
                  </p>
                </div>

                {/* Category Filters */}
                <div className="flex gap-2 overflow-x-auto p-4 border-b border-white/[0.06]">
                  {["All", "Added Balance", "Expense", "Savings"].map(
                    (filter) => (
                      <button
                        key={filter}
                        onClick={() => setHistoryFilter(filter)}
                        className={`shrink-0 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition ${
                          historyFilter === filter
                            ? "bg-emerald-400 text-black"
                            : "bg-white/[0.04] text-gray-400 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        {filter}
                      </button>
                    )
                  )}
                </div>

                {filteredTransactions.length === 0 ? (
                  <div className="py-16 text-center">
                    <History
                      size={35}
                      className="mx-auto text-gray-600 mb-3"
                    />
                    <p className="text-gray-400 text-sm">
                      No transactions found
                    </p>
                    <p className="text-gray-600 text-xs mt-1">
                      Try another category or month.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.05]">
                    {filteredTransactions.map((item) => {
                      const Icon = getIcon(item);

                      return (
                        <div
                          key={item.id}
                          className="flex justify-between items-center gap-3 p-4 hover:bg-white/[0.025] transition"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`p-3 rounded-xl shrink-0 ${getTransactionBg(
                                item.type
                              )} ${getTransactionColor(item.type)}`}
                            >
                              <Icon size={19} />
                            </div>

                            <div className="min-w-0">
                              <p className="text-sm font-medium truncate">
                                {item.name}
                              </p>
                              <p className="text-xs text-gray-500 mt-1">
                                {getDate(item.date)} ·{" "}
                                {getTransactionLabel(item.type)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span
                              className={`text-sm font-semibold whitespace-nowrap ${getTransactionColor(
                                item.type
                              )}`}
                            >
                              {getTransactionSign(item.type)}
                              {formatMoney(item.amount)}
                            </span>

                            <button
                              onClick={() => openEditTransaction(item)}
                              title="Edit transaction"
                              className="p-2 rounded-lg bg-white/5 text-gray-400 hover:text-emerald-400 hover:bg-emerald-400/10 transition"
                            >
                              <Settings size={16} />
                            </button>

                            <button
                              onClick={() => handleDeleteTransaction(item)}
                              title="Delete transaction"
                              className="p-2 rounded-lg bg-white/5 text-gray-400 hover:text-red-400 hover:bg-red-400/10 transition"
                            >
                              <X size={16} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Savings Goals */}
          {activeTab === "Savings Goals" && (
            <section>
              <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div>
                  <h3 className="text-lg font-bold">Your Savings Funds</h3>
                  <p className="text-sm text-gray-500 mt-1">
                    Create goals and save towards your dreams.
                  </p>
                </div>

                <button
                  onClick={() => setShowFundModal(true)}
                  className="flex items-center gap-2 bg-emerald-400 hover:bg-emerald-300 text-black font-semibold text-sm px-5 py-3 rounded-xl"
                >
                  <Plus size={18} /> Create Fund
                </button>
              </div>

              {funds.length === 0 ? (
                <div className="min-h-[300px] rounded-3xl border border-white/[0.07] bg-white/[0.025] flex flex-col items-center justify-center text-center p-6">
                  <PiggyBank size={40} className="text-purple-400 mb-4" />
                  <h3 className="text-lg font-bold">
                    No savings funds yet
                  </h3>
                  <p className="text-sm text-gray-500 mt-2">
                    Create your first fund and start saving.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {funds.map((fund) => {
                    const saved = getFundBalance(fund.id);
                    const progress =
                      fund.target > 0
                        ? Math.min((saved / fund.target) * 100, 100)
                        : 0;

                    return (
                      <div
                        key={fund.id}
                        className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-5"
                      >
                        <div className="flex items-center justify-between mb-5">
                          <div className="w-11 h-11 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center">
                            <PiggyBank size={22} />
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-xs text-emerald-400 font-semibold mr-2">
                              {progress.toFixed(1)}%
                            </span>

                            <button
                              onClick={() => openEditFund(fund)}
                              className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 transition"
                              title="Edit fund"
                            >
                              <Settings size={16} />
                            </button>

                            <button
                              onClick={() => handleDeleteFund(fund)}
                              className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition"
                              title="Delete fund"
                            >
                              <X size={16} />
                            </button>
                          </div>
                        </div>

                        <h3 className="font-semibold text-lg">
                          {fund.name}
                        </h3>

                        <div className="flex justify-between items-end mt-4 mb-2">
                          <div>
                            <p className="text-xs text-gray-500">
                              Saved amount
                            </p>
                            <p className="text-xl font-bold mt-1">
                              {formatMoney(saved)}
                            </p>
                          </div>

                          <p className="text-xs text-gray-500">
                            Goal: {formatMoney(fund.target)}
                          </p>
                        </div>

                        <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-purple-500 to-emerald-400"
                            style={{ width: `${progress}%` }}
                          />
                        </div>

                        <p className="text-xs text-gray-500 mt-3">
                          {formatMoney(Math.max(0, fund.target - saved))}{" "}
                          remaining
                        </p>

                        <div className="grid grid-cols-2 gap-2 mt-5">
                          <button
                            onClick={() => openSavingsModal(fund)}
                            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-black font-semibold text-sm py-3 transition"
                          >
                            <Plus size={17} /> Add Money
                          </button>

                          <button
                            onClick={() => openWithdrawModal(fund)}
                            disabled={saved <= 0}
                            className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-white font-semibold text-sm py-3 transition disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <ArrowUpRight size={17} /> Withdraw
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Settings */}
          {activeTab === "Settings" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold">Settings</h2>
                <p className="text-gray-500 text-sm mt-1">
                  Manage your account and preferences.
                </p>
              </div>

              <div className="rounded-3xl border border-white/[0.07] bg-white/[0.025] p-6">
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-12 h-12 rounded-2xl bg-purple-500/10 flex items-center justify-center">
                    <Settings size={23} className="text-purple-400" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white">
                      Account Information
                    </h3>
                    <p className="text-gray-500 text-xs">
                      Your MyPocket account
                    </p>
                  </div>
                </div>

                <div className="border-t border-white/[0.07] pt-4">
                  <p className="text-xs text-gray-500 mb-1">
                    Email Address
                  </p>
                  <p className="text-sm text-white break-all">
                    {session?.user?.email}
                  </p>
                </div>
              </div>

              <div className="rounded-3xl border border-red-500/10 bg-red-500/[0.025] p-6">
                <h3 className="font-bold text-white">Sign Out</h3>
                <p className="text-gray-500 text-sm mt-2 mb-5">
                  Sign out of your MyPocket account on this device.
                </p>

                <button
                  onClick={async () => {
                    const { error } = await supabase.auth.signOut();

                    if (error) alert(error.message);
                  }}
                  className="px-5 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition font-semibold text-sm"
                >
                  Sign Out
                </button>
              </div>
            </div>
          )}

          <footer className="text-center text-xs text-gray-700 mt-8">
            MyPocket © 2026 · Manage money, build dreams.
          </footer>
        </main>
      </div>

      {/* Mobile navigation */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-20 border-t border-white/[0.08] bg-[#0B0F1B]/95 backdrop-blur-xl px-2 py-3">
        <div className="flex justify-around">
          {navItems.map(({ name, icon: Icon }) => (
            <button
              key={name}
              onClick={() => setActiveTab(name)}
              className={`flex flex-col items-center gap-1 px-3 py-1 ${
                activeTab === name ? "text-emerald-400" : "text-gray-500"
              }`}
            >
              <Icon size={20} />
              <span className="text-[10px]">
                {name === "Savings Goals" ? "Goals" : name}
              </span>
            </button>
          ))}
        </div>
      </nav>

      {/* Transaction modal */}
      {modal && (
        <div
          onClick={closeModal}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-white/10 bg-[#111725] shadow-2xl p-6"
          >
            <div className="flex items-center justify-between mb-7">
              <div>
                <h3 className="text-xl font-bold">
                  {modal === "income" ? "Add Balance" : "Add Expense"}
                </h3>
                <p className="text-xs text-gray-500 mt-1">
                  {modal === "income"
                    ? "Record your new income"
                    : "Record a new expense"}
                </p>
              </div>
              <button
                onClick={closeModal}
                disabled={savingTransaction}
                className="p-2 rounded-xl bg-white/5 text-gray-400 hover:text-white"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="text-xs text-gray-400 block mb-2">
                  Amount (BDT)
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-400 text-lg font-semibold">
                    ৳
                  </span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    autoFocus
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Enter amount"
                    className="w-full rounded-xl border border-white/10 bg-white/[0.04] pl-10 pr-4 py-4 text-xl font-semibold outline-none focus:border-emerald-400/60"
                  />
                </div>
              </div>

              {modal === "expense" && (
                <div>
                  <label className="text-xs text-gray-400 block mb-2">
                    Expense Category
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {categories.map(({ name, icon: Icon }) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setCategory(name)}
                        className={`flex items-center gap-2 rounded-xl border p-3 text-sm transition ${
                          category === name
                            ? "border-emerald-400/50 bg-emerald-400/10 text-emerald-400"
                            : "border-white/10 bg-white/[0.03] text-gray-400"
                        }`}
                      >
                        <Icon size={17} /> {name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs text-gray-400 block mb-2">
                  Description{" "}
                  <span className="text-gray-600">(Optional)</span>
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    modal === "income"
                      ? "e.g. Monthly Salary"
                      : "e.g. Monthly house rent"
                  }
                  className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm outline-none focus:border-emerald-400/60"
                />
              </div>

              <div className="flex items-center gap-2 text-xs text-gray-500">
                <CalendarDays size={15} />
                {new Date().toLocaleDateString("en-BD", {
                  timeZone: "Asia/Dhaka",
                  dateStyle: "long",
                })}
              </div>

              <button
                type="submit"
                disabled={savingTransaction}
                className={`w-full rounded-xl py-4 font-semibold text-sm transition disabled:opacity-50 ${
                  modal === "income"
                    ? "bg-emerald-400 hover:bg-emerald-300 text-black"
                    : "bg-red-500 hover:bg-red-400 text-white"
                }`}
              >
                {savingTransaction
                  ? "Saving..."
                  : modal === "income"
                    ? "Confirm & Add Balance"
                    : "Confirm Expense"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Create Fund Modal */}
      {showFundModal && (
        <div
          onClick={() => !savingFund && setShowFundModal(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-white/10 bg-[#111725] shadow-2xl p-6"
          >
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-xl font-bold">Create Savings Fund</h3>
                <p className="text-xs text-gray-500 mt-1">
                  Give your savings a goal.
                </p>
              </div>
              <button
                onClick={() => setShowFundModal(false)}
                disabled={savingFund}
                className="p-2 rounded-xl bg-white/5 text-gray-400"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleCreateFund} className="space-y-5">
              <div>
                <label className="text-xs text-gray-400 block mb-2">
                  Fund Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={fundName}
                  onChange={(e) => setFundName(e.target.value)}
                  placeholder="e.g. New Mobile"
                  className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 outline-none focus:border-emerald-400/60"
                />
              </div>

              <div>
                <label className="text-xs text-gray-400 block mb-2">
                  Target Amount (BDT)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={fundTarget}
                  onChange={(e) => setFundTarget(e.target.value)}
                  placeholder="e.g. 30000"
                  className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 outline-none focus:border-emerald-400/60"
                />
              </div>

              <button
                type="submit"
                disabled={savingFund}
                className="w-full rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-black font-semibold py-4"
              >
                {savingFund ? "Creating..." : "Create Savings Fund"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add Savings Modal */}
      {selectedFund && (
        <div
          onClick={closeSavingsModal}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-white/10 bg-[#111725] shadow-2xl p-6"
          >
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-xl font-bold">Add to Savings</h3>
                <p className="text-xs text-gray-500 mt-1">
                  Fund: {selectedFund.name}
                </p>
              </div>
              <button
                onClick={closeSavingsModal}
                disabled={savingDeposit}
                className="p-2 rounded-xl bg-white/5 text-gray-400"
              >
                <X size={19} />
              </button>
            </div>

            <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-4 mb-5">
              <p className="text-xs text-gray-500">Available Balance</p>
              <p className="text-2xl font-bold text-emerald-400 mt-1">
                {formatMoney(balance)}
              </p>
            </div>

            <form onSubmit={handleAddSavings} className="space-y-5">
              <div>
                <label className="text-xs text-gray-400 block mb-3">
                  Quick Amounts
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[5, 10, 20, 50, 100, 200, 500, 1000].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setSavingsAmount(String(value))}
                      className={`rounded-xl border py-3 text-sm font-semibold transition ${
                        Number(savingsAmount) === value
                          ? "border-emerald-400 bg-emerald-400/10 text-emerald-400"
                          : "border-white/10 bg-white/[0.03] text-gray-400 hover:bg-white/10"
                      }`}
                    >
                      ৳{value}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs text-gray-400 block mb-2">
                  Custom Amount (BDT)
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-400 text-lg font-semibold">
                    ৳
                  </span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={savingsAmount}
                    onChange={(e) => setSavingsAmount(e.target.value)}
                    placeholder="Enter amount"
                    className="w-full rounded-xl border border-white/10 bg-white/[0.04] pl-10 pr-4 py-4 text-xl font-semibold outline-none focus:border-emerald-400/60"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingDeposit}
                className="w-full rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-black font-semibold py-4 transition"
              >
                {savingDeposit ? "Saving..." : "Confirm & Save Money"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Withdrawal Modal */}
      {selectedWithdrawFund && (
        <div
          onClick={closeWithdrawModal}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-white/10 bg-[#111725] shadow-2xl p-6"
          >
            {withdrawSuccess ? (
              <div className="text-center py-6">
                <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center mx-auto mb-5">
                  <TrendingUp size={30} />
                </div>

                <h3 className="text-xl font-bold">
                  Withdrawal Successful!
                </h3>

                <p className="text-gray-400 text-sm mt-3">
                  {formatMoney(Number(withdrawAmount))} has been withdrawn
                  from {selectedWithdrawFund.name}.
                </p>

                <button
                  onClick={closeWithdrawModal}
                  className="w-full mt-7 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-black font-semibold py-4"
                >
                  Done
                </button>
              </div>
            ) : showWithdrawConfirm ? (
              <div className="text-center py-4">
                <div className="w-16 h-16 rounded-full bg-amber-500/10 text-amber-400 flex items-center justify-center mx-auto mb-5">
                  <Wallet size={30} />
                </div>

                <h3 className="text-xl font-bold">Confirm Withdrawal</h3>
                <p className="text-sm text-gray-400 mt-3">
                  Are you sure you want to withdraw this amount?
                </p>

                <p className="text-3xl font-bold text-emerald-400 mt-5">
                  {formatMoney(Number(withdrawAmount))}
                </p>

                <p className="text-xs text-gray-500 mt-2">
                  From {selectedWithdrawFund.name}
                </p>

                <div className="grid grid-cols-2 gap-3 mt-7">
                  <button
                    onClick={() => setShowWithdrawConfirm(false)}
                    disabled={savingWithdrawal}
                    className="rounded-xl border border-white/10 bg-white/5 text-white font-semibold py-3"
                  >
                    Go Back
                  </button>

                  <button
                    onClick={confirmWithdrawal}
                    disabled={savingWithdrawal}
                    className="rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-black font-semibold py-3"
                  >
                    {savingWithdrawal ? "Processing..." : "Yes, Withdraw"}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-xl font-bold">Withdraw Savings</h3>
                    <p className="text-xs text-gray-500 mt-1">
                      Fund: {selectedWithdrawFund.name}
                    </p>
                  </div>

                  <button
                    onClick={closeWithdrawModal}
                    className="p-2 rounded-xl bg-white/5 text-gray-400"
                  >
                    <X size={19} />
                  </button>
                </div>

                <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-4 mb-5">
                  <p className="text-xs text-gray-500">
                    Available in this fund
                  </p>
                  <p className="text-2xl font-bold text-emerald-400 mt-1">
                    {formatMoney(
                      getFundBalance(selectedWithdrawFund.id)
                    )}
                  </p>
                </div>

                <form
                  onSubmit={handleWithdrawRequest}
                  className="space-y-5"
                >
                  <div>
                    <label className="text-xs text-gray-400 block mb-3">
                      Quick Amounts
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[100, 200, 500].map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setWithdrawAmount(String(value))}
                          className={`rounded-xl border py-3 text-sm font-semibold transition ${
                            Number(withdrawAmount) === value
                              ? "border-emerald-400 bg-emerald-400/10 text-emerald-400"
                              : "border-white/10 bg-white/[0.03] text-gray-400 hover:bg-white/10"
                          }`}
                        >
                          ৳{value}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs text-gray-400 block mb-2">
                      Custom Amount (BDT)
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-400 text-lg font-semibold">
                        ৳
                      </span>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        required
                        max={getFundBalance(selectedWithdrawFund.id)}
                        value={withdrawAmount}
                        onChange={(e) => setWithdrawAmount(e.target.value)}
                        placeholder="Enter amount"
                        className="w-full rounded-xl border border-white/10 bg-white/[0.04] pl-10 pr-4 py-4 text-xl font-semibold outline-none focus:border-emerald-400/60"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full rounded-xl bg-emerald-400 hover:bg-emerald-300 text-black font-semibold py-4 transition"
                  >
                    Continue to Confirmation
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* Edit Transaction Modal */}
      {editingTransaction && (
        <div
          onClick={closeEditTransaction}
          className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-white/10 bg-[#111725] shadow-2xl p-6"
          >
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-xl font-bold">Edit Transaction</h3>
                <p className="text-xs text-gray-500 mt-1">
                  Update your transaction details.
                </p>
              </div>

              <button
                onClick={closeEditTransaction}
                disabled={savingEdit}
                className="p-2 rounded-xl bg-white/5 text-gray-400 hover:text-white"
              >
                <X size={19} />
              </button>
            </div>

            <form
              onSubmit={handleUpdateTransaction}
              className="space-y-5"
            >
              <div>
                <label className="text-xs text-gray-400 block mb-2">
                  Transaction Type
                </label>
                <div className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-emerald-400">
                  {getTransactionLabel(editingTransaction.type)}
                </div>
              </div>

              <div>
                <label className="text-xs text-gray-400 block mb-2">
                  Amount (BDT)
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-lg font-semibold outline-none focus:border-emerald-400/60"
                />
              </div>

              <div>
                <label className="text-xs text-gray-400 block mb-2">
                  Description
                </label>
                <input
                  type="text"
                  maxLength={80}
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm outline-none focus:border-emerald-400/60"
                />
              </div>

              <div>
                <label className="text-xs text-gray-400 block mb-2">
                  Category
                </label>
                <input
                  type="text"
                  maxLength={40}
                  required
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm outline-none focus:border-emerald-400/60"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={closeEditTransaction}
                  disabled={savingEdit}
                  className="flex-1 rounded-xl border border-white/10 bg-white/5 text-white font-semibold py-4"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={savingEdit}
                  className="flex-1 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-black font-semibold py-4"
                >
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Fund Modal */}
      {editingFund && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <form
            onSubmit={handleUpdateFund}
            className="w-full max-w-md rounded-3xl border border-white/10 bg-[#111827] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold">Edit Savings Fund</h2>
              <button
                type="button"
                onClick={closeEditFund}
                disabled={savingFundEdit}
                className="p-2 rounded-xl hover:bg-white/10 text-gray-400"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-2">
                  Fund Name
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={editFundName}
                  onChange={(e) => setEditFundName(e.target.value)}
                  placeholder="Enter fund name"
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none focus:border-emerald-400"
                  required
                />
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-2">
                  Target Amount (৳)
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={editFundTarget}
                  onChange={(e) => setEditFundTarget(e.target.value)}
                  placeholder="Enter target amount"
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none focus:border-emerald-400"
                  required
                />
              </div>
            </div>

            <div className="flex gap-3 mt-7">
              <button
                type="button"
                onClick={closeEditFund}
                disabled={savingFundEdit}
                className="flex-1 rounded-xl border border-white/10 py-3 text-gray-300 hover:bg-white/5"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={savingFundEdit}
                className="flex-1 rounded-xl bg-emerald-400 py-3 font-semibold text-black hover:bg-emerald-300 disabled:opacity-50"
              >
                {savingFundEdit ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default App;

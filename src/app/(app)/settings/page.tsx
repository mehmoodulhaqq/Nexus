
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Save,
  UserRound,
  Building2,
  LogOut,
  UserPlus,
  LogIn,
  ShieldCheck,
} from "lucide-react";

import { createClient } from "@/lib/supabase/browser";
import { isMissingAuthSession } from "@/lib/supabase/auth-errors";
import {
  readGuestValue,
  writeGuestValue,
} from "@/lib/guest/storage";
import {
  getGuestRecords,
  saveGuestRecord,
} from "@/lib/guest/database";
import {
  Button,
  FormField,
  Input,
  Select,
  Textarea,
} from "@/components/shared-ui";

type ProfileForm = {
  full_name: string;
};

type BusinessForm = {
  business_name: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  city: string;
  country: string;
  tax_number: string;
  default_currency: string;
  invoice_prefix: string;
  proposal_prefix: string;
};

const initialBusiness: BusinessForm = {
  business_name: "",
  email: "",
  phone: "",
  website: "",
  address: "",
  city: "",
  country: "",
  tax_number: "",
  default_currency: "USD",
  invoice_prefix: "INV",
  proposal_prefix: "PROP",
};

const currencyOptions = [
  { value: "USD", label: "USD — US Dollar" },
  { value: "EUR", label: "EUR — Euro" },
  { value: "GBP", label: "GBP — British Pound" },
  { value: "PKR", label: "PKR — Pakistani Rupee" },
  { value: "AED", label: "AED — UAE Dirham" },
  { value: "CAD", label: "CAD — Canadian Dollar" },
  { value: "AUD", label: "AUD — Australian Dollar" },
  { value: "SAR", label: "SAR — Saudi Riyal" },
  { value: "INR", label: "INR — Indian Rupee" },
];

const GUEST_BUSINESS_ID = "guest-business-settings";

function hasSupabaseConfig() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

function getGuestBusinessSettings(): BusinessForm {
  const record = getGuestRecords("business_settings")[0];

  if (!record) {
    return initialBusiness;
  }

  return {
    business_name: record.business_name ?? "",
    email: record.email ?? "",
    phone: record.phone ?? "",
    website: record.website ?? "",
    address: record.address ?? "",
    city: record.city ?? "",
    country: record.country ?? "",
    tax_number: record.tax_number ?? "",
    default_currency: record.default_currency ?? "USD",
    invoice_prefix: record.invoice_prefix ?? "INV",
    proposal_prefix: record.proposal_prefix ?? "PROP",
  };
}

export default function SettingsPage() {
  const router = useRouter();

  const [profile, setProfile] = useState<ProfileForm>({
    full_name: "",
  });

  const [business, setBusiness] =
    useState<BusinessForm>(initialBusiness);

  const [email, setEmail] = useState("");
  const [isGuest, setIsGuest] = useState(true);

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingBusiness, setSavingBusiness] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const [profileMessage, setProfileMessage] = useState("");
  const [businessMessage, setBusinessMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadSettings() {
      setLoading(true);
      setError("");

      try {
        // No Supabase configuration means this is a local guest workspace.
        if (!hasSupabaseConfig()) {
          const guestProfile = readGuestValue<ProfileForm>(
            "profile",
            { full_name: "" },
          );

          if (!active) return;

          setIsGuest(true);
          setProfile(guestProfile);
          setBusiness(getGuestBusinessSettings());
          setEmail("");
          setLoading(false);
          return;
        }

        const supabase = createClient();

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (!active) return;

        if (authError && !isMissingAuthSession(authError)) {
          throw new Error(
            "Your session could not be verified. Please try again.",
          );
        }

        // No authenticated user means a guest workspace.
        if (!user) {
          const guestProfile = readGuestValue<ProfileForm>(
            "profile",
            { full_name: "" },
          );

          setIsGuest(true);
          setProfile(guestProfile);
          setBusiness(getGuestBusinessSettings());
          setEmail("");
          setLoading(false);
          return;
        }

        setIsGuest(false);
        setEmail(user.email ?? "");

        const [
          { data: profileData, error: profileError },
          { data: businessData, error: businessError },
        ] = await Promise.all([
          supabase
            .from("profiles")
            .select("full_name")
            .eq("id", user.id)
            .maybeSingle(),

          supabase
            .from("business_settings")
            .select(
              "business_name, email, phone, website, address, city, country, tax_number, default_currency, invoice_prefix, proposal_prefix",
            )
            .eq("user_id", user.id)
            .maybeSingle(),
        ]);

        if (!active) return;

        if (profileError || businessError) {
          throw new Error(
            profileError?.message ||
              businessError?.message ||
              "Could not load settings.",
          );
        }

        setProfile({
          full_name:
            profileData?.full_name ||
            user.user_metadata?.full_name ||
            "",
        });

        setBusiness({
          business_name: businessData?.business_name ?? "",
          email: businessData?.email ?? "",
          phone: businessData?.phone ?? "",
          website: businessData?.website ?? "",
          address: businessData?.address ?? "",
          city: businessData?.city ?? "",
          country: businessData?.country ?? "",
          tax_number: businessData?.tax_number ?? "",
          default_currency: businessData?.default_currency ?? "USD",
          invoice_prefix: businessData?.invoice_prefix ?? "INV",
          proposal_prefix: businessData?.proposal_prefix ?? "PROP",
        });

        setLoading(false);
      } catch (err) {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : "Could not load settings.",
        );
        setLoading(false);
      }
    }

    void loadSettings();

    return () => {
      active = false;
    };
  }, []);

  function updateBusiness<K extends keyof BusinessForm>(
    key: K,
    value: BusinessForm[K],
  ) {
    setBusiness((current) => ({
      ...current,
      [key]: value,
    }));
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileMessage("");
    setError("");

    const fullName = profile.full_name.trim();

    if (fullName.length < 2) {
      setError("Your name must contain at least 2 characters.");
      return;
    }

    setSavingProfile(true);

    try {
      if (isGuest) {
        writeGuestValue<ProfileForm>("profile", {
          full_name: fullName,
        });
      } else {
        const supabase = createClient();

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          throw new Error(
            "Your session has expired. Please sign in again.",
          );
        }

        const [{ error: profileError }, { error: authUpdateError }] =
          await Promise.all([
            supabase
              .from("profiles")
              .upsert(
                {
                  id: user.id,
                  full_name: fullName,
                },
                { onConflict: "id" },
              ),

            supabase.auth.updateUser({
              data: {
                full_name: fullName,
              },
            }),
          ]);

        if (profileError || authUpdateError) {
          throw new Error(
            profileError?.message ||
              authUpdateError?.message ||
              "Could not save your profile.",
          );
        }
      }

      setProfile({ full_name: fullName });
      setProfileMessage("Profile updated successfully.");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save your profile.",
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function saveBusiness(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusinessMessage("");
    setError("");

    if (!/^[A-Z]{3}$/.test(business.default_currency)) {
      setError("Select a valid three-letter currency code.");
      return;
    }

    if (
      business.website.trim() &&
      !/^https?:\/\/.+/i.test(business.website.trim())
    ) {
      setError("Website must begin with http:// or https://.");
      return;
    }

    if (
      !business.invoice_prefix.trim() ||
      !business.proposal_prefix.trim()
    ) {
      setError("Invoice and proposal prefixes are required.");
      return;
    }

    setSavingBusiness(true);

    try {
      const values = {
        business_name: business.business_name.trim(),
        email: business.email.trim() || null,
        phone: business.phone.trim() || null,
        website: business.website.trim() || null,
        address: business.address.trim() || null,
        city: business.city.trim() || null,
        country: business.country.trim() || null,
        tax_number: business.tax_number.trim() || null,
        default_currency: business.default_currency,
        invoice_prefix: business.invoice_prefix.trim().toUpperCase(),
        proposal_prefix: business.proposal_prefix.trim().toUpperCase(),
      };

      if (isGuest) {
        const existing = getGuestRecords("business_settings")[0];
        const now = new Date().toISOString();

        saveGuestRecord("business_settings", {
          id: existing?.id ?? GUEST_BUSINESS_ID,
          ...values,
          created_at: existing?.created_at ?? now,
          updated_at: now,
        });
      } else {
        const supabase = createClient();

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          throw new Error(
            "Your session has expired. Please sign in again.",
          );
        }

        const { error: saveError } = await supabase
          .from("business_settings")
          .upsert(
            {
              user_id: user.id,
              ...values,
            },
            { onConflict: "user_id" },
          );

        if (saveError) {
          throw new Error(saveError.message);
        }
      }

      setBusiness({
        ...business,
        ...values,
        email: values.email ?? "",
        phone: values.phone ?? "",
        website: values.website ?? "",
        address: values.address ?? "",
        city: values.city ?? "",
        country: values.country ?? "",
        tax_number: values.tax_number ?? "",
      });

      setBusinessMessage("Business settings saved successfully.");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save business settings.",
      );
    } finally {
      setSavingBusiness(false);
    }
  }

  async function handleSignOut() {
    if (isGuest) return;

    setSigningOut(true);
    setError("");

    try {
      const supabase = createClient();
      const { error: signOutError } = await supabase.auth.signOut();

      if (signOutError) {
        throw new Error(signOutError.message);
      }

      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not sign out.",
      );
      setSigningOut(false);
    }
  }

  if (loading) {
    return (
      <div className="page-container">
        <p className="text-sm text-text-secondary">
          Loading settings...
        </p>
      </div>
    );
  }

  return (
    <div className="page-container mx-auto max-w-4xl space-y-7">
      <div>
        <h1 className="font-heading text-2xl font-bold text-text-main">
          Settings
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          Manage your account, personal profile, and business information.
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-danger"
        >
          {error}
        </p>
      )}

      {/* Account status */}
      <section className="rounded-xl border border-border bg-white p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <ShieldCheck size={19} />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold text-text-main">
                Account
              </h2>

              <span
                className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                  isGuest
                    ? "bg-amber-50 text-amber-700"
                    : "bg-green-50 text-green-700"
                }`}
              >
                {isGuest ? "Guest workspace" : "Registered account"}
              </span>
            </div>

            {isGuest ? (
              <>
                <p className="mt-2 text-sm leading-6 text-text-secondary">
                  You are currently using Nexus as a guest. Your workspace
                  is saved in this browser on this device.
                </p>

                <p className="mt-2 text-sm leading-6 text-text-secondary">
                  Create an account when you are ready to preserve your
                  workspace with your account and access it from other
                  devices. Clearing browser storage can remove guest data.
                </p>

                <div className="mt-4 flex flex-wrap gap-3">
                  <Link
                    href="/sign-up"
                    className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-hover"
                  >
                    <UserPlus size={16} />
                    Create account
                  </Link>

                  <Link
                    href="/sign-in"
                    className="inline-flex items-center gap-2 rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-semibold text-text-main transition hover:bg-[#FAF8FF]"
                  >
                    <LogIn size={16} />
                    Log in
                  </Link>
                </div>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm text-text-secondary">
                  Your Nexus workspace is associated with your registered
                  account.
                </p>

                <p className="mt-3 text-sm font-medium text-text-main">
                  {email || "No email address available"}
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Personal profile */}
      <section className="rounded-xl border border-border bg-white">
        <div className="flex items-center gap-3 border-b border-border p-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <UserRound size={19} />
          </span>

          <div>
            <h2 className="font-semibold text-text-main">
              Personal profile
            </h2>
            <p className="text-xs text-text-secondary">
              Your personal information
            </p>
          </div>
        </div>

        <form onSubmit={saveProfile} className="space-y-5 p-5">
          <FormField label="Full name" htmlFor="full_name" required>
            <Input
              id="full_name"
              required
              maxLength={100}
              value={profile.full_name}
              onChange={(event) =>
                setProfile({ full_name: event.target.value })
              }
              placeholder="Your full name"
            />
          </FormField>

          <FormField label="Account email" htmlFor="account_email">
            <Input
              id="account_email"
              value={
                email ||
                (isGuest ? "Guest workspace — no email linked" : "")
              }
              disabled
              type="text"
            />
          </FormField>

          {profileMessage && (
            <p role="status" className="text-sm text-success">
              {profileMessage}
            </p>
          )}

          <div className="flex justify-end">
            <Button
              type="submit"
              loading={savingProfile}
              leftIcon={<Save size={16} />}
            >
              Save profile
            </Button>
          </div>
        </form>
      </section>

      {/* Business information */}
      <section className="rounded-xl border border-border bg-white">
        <div className="flex items-center gap-3 border-b border-border p-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <Building2 size={19} />
          </span>

          <div>
            <h2 className="font-semibold text-text-main">
              Business information
            </h2>
            <p className="text-xs text-text-secondary">
              Used on your proposals and invoices
            </p>
          </div>
        </div>

        <form onSubmit={saveBusiness} className="space-y-6 p-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField label="Business name" htmlFor="business_name">
              <Input
                id="business_name"
                value={business.business_name}
                onChange={(event) =>
                  updateBusiness("business_name", event.target.value)
                }
                placeholder="Your studio or business name"
              />
            </FormField>

            <FormField label="Business email" htmlFor="business_email">
              <Input
                id="business_email"
                type="email"
                value={business.email}
                onChange={(event) =>
                  updateBusiness("email", event.target.value)
                }
                placeholder="hello@example.com"
              />
            </FormField>

            <FormField label="Phone" htmlFor="business_phone">
              <Input
                id="business_phone"
                value={business.phone}
                onChange={(event) =>
                  updateBusiness("phone", event.target.value)
                }
                placeholder="+1 234 567 890"
              />
            </FormField>

            <FormField label="Website" htmlFor="business_website">
              <Input
                id="business_website"
                type="url"
                value={business.website}
                onChange={(event) =>
                  updateBusiness("website", event.target.value)
                }
                placeholder="https://example.com"
              />
            </FormField>

            <div className="sm:col-span-2">
              <FormField label="Address" htmlFor="business_address">
                <Textarea
                  id="business_address"
                  rows={2}
                  value={business.address}
                  onChange={(event) =>
                    updateBusiness("address", event.target.value)
                  }
                  placeholder="Street address"
                />
              </FormField>
            </div>

            <FormField label="City" htmlFor="business_city">
              <Input
                id="business_city"
                value={business.city}
                onChange={(event) =>
                  updateBusiness("city", event.target.value)
                }
              />
            </FormField>

            <FormField label="Country" htmlFor="business_country">
              <Input
                id="business_country"
                value={business.country}
                onChange={(event) =>
                  updateBusiness("country", event.target.value)
                }
              />
            </FormField>

            <FormField label="Tax number" htmlFor="tax_number">
              <Input
                id="tax_number"
                value={business.tax_number}
                onChange={(event) =>
                  updateBusiness("tax_number", event.target.value)
                }
              />
            </FormField>

            <FormField label="Default currency" htmlFor="currency">
              <Select
                id="currency"
                value={business.default_currency}
                onChange={(event) =>
                  updateBusiness("default_currency", event.target.value)
                }
                options={currencyOptions}
              />
            </FormField>
          </div>

          <div className="border-t border-border pt-5">
            <h3 className="font-semibold text-text-main">
              Document numbering
            </h3>

            <p className="mt-1 text-xs text-text-secondary">
              These prefixes are used when generating new document numbers.
            </p>

            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <FormField
                label="Invoice prefix"
                htmlFor="invoice_prefix"
                required
              >
                <Input
                  id="invoice_prefix"
                  required
                  maxLength={12}
                  value={business.invoice_prefix}
                  onChange={(event) =>
                    updateBusiness("invoice_prefix", event.target.value)
                  }
                />
              </FormField>

              <FormField
                label="Proposal prefix"
                htmlFor="proposal_prefix"
                required
              >
                <Input
                  id="proposal_prefix"
                  required
                  maxLength={12}
                  value={business.proposal_prefix}
                  onChange={(event) =>
                    updateBusiness("proposal_prefix", event.target.value)
                  }
                />
              </FormField>
            </div>
          </div>

          {businessMessage && (
            <p role="status" className="text-sm text-success">
              {businessMessage}
            </p>
          )}

          <div className="flex justify-end border-t border-border pt-5">
            <Button
              type="submit"
              loading={savingBusiness}
              leftIcon={<Save size={16} />}
            >
              Save business settings
            </Button>
          </div>
        </form>
      </section>

      {/* Registered account sign-out */}
      {!isGuest && (
        <section className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-white p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-text-main">
              Sign out
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              Sign out of your Nexus account on this device.
            </p>
          </div>

          <Button
            type="button"
            variant="danger"
            className="!bg-gradient-to-r !from-red-500 !to-rose-600 !text-white shadow-md shadow-red-200/70 transition hover:!from-red-600 hover:!to-rose-700 hover:shadow-lg hover:shadow-red-200"
            loading={signingOut}
            onClick={handleSignOut}
            leftIcon={<LogOut size={16} />}
          >
            Sign out
          </Button>
        </section>
      )}
    </div>
  );
}

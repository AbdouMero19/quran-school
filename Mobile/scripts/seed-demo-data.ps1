param(
  [switch]$ConfirmReset
)

$ErrorActionPreference = "Stop"

if (-not $ConfirmReset) {
  throw "This replaces all users and school data. Run again with -ConfirmReset."
}

$projectRef = "vqezljfhqlxekyzfqtyo"
$baseUrl = "https://$projectRef.supabase.co"
# Supabase Auth has a hard minimum of six password characters.
$demoPassword = "123456"

function Arabic([string]$escaped) {
  return ConvertFrom-Json ('"' + $escaped + '"')
}

$accounts = @(
  @{ Key = "director_primary"; Name = Arabic "\u0639\u0628\u062f \u0627\u0644\u0648\u0647\u0627\u0628 \u0645\u0631\u064a\u062c\u0629"; Phone = "+213555406574"; Role = "director"; Active = $true },
  @{ Key = "director_secondary"; Name = Arabic "\u0645\u062f\u064a\u0631 \u0627\u0644\u0645\u062f\u0631\u0633\u0629"; Phone = "+213555555555"; Role = "director"; Active = $true },
  @{ Key = "admin"; Name = Arabic "\u0623\u0645\u064a\u0646\u0629 \u0628\u0646 \u0639\u0644\u064a"; Phone = "+213551000001"; Role = "admin"; Active = $true },
  @{ Key = "teacher_youcef"; Name = Arabic "\u064a\u0648\u0633\u0641 \u0631\u062d\u0645\u0627\u0646\u064a"; Phone = "+213552000001"; Role = "teacher"; Roles = @("teacher", "parent"); Active = $true },
  @{ Key = "teacher_fatima"; Name = Arabic "\u0641\u0627\u0637\u0645\u0629 \u0627\u0644\u0632\u0647\u0631\u0627\u0621 \u0642\u0627\u0633\u064a"; Phone = "+213552000002"; Role = "teacher"; Active = $true },
  @{ Key = "teacher_mohamed"; Name = Arabic "\u0645\u062d\u0645\u062f \u0623\u0645\u064a\u0646 \u0628\u0646 \u0633\u0639\u064a\u062f"; Phone = "+213552000003"; Role = "teacher"; Active = $true },
  @{ Key = "parent_karim"; Name = Arabic "\u0643\u0631\u064a\u0645 \u062d\u062f\u0627\u062f"; Phone = "+213553000001"; Role = "parent"; Active = $true },
  @{ Key = "parent_nadia"; Name = Arabic "\u0646\u0627\u062f\u064a\u0629 \u062d\u062f\u0627\u062f"; Phone = "+213553000002"; Role = "parent"; Active = $true },
  @{ Key = "parent_samir"; Name = Arabic "\u0633\u0645\u064a\u0631 \u0628\u0646 \u0639\u0644\u064a"; Phone = "+213553000003"; Role = "parent"; Active = $true },
  @{ Key = "parent_leila"; Name = Arabic "\u0644\u064a\u0644\u0649 \u0628\u0646 \u0639\u0644\u064a"; Phone = "+213553000004"; Role = "parent"; Active = $true },
  @{ Key = "parent_mourad"; Name = Arabic "\u0645\u0631\u0627\u062f \u0633\u0639\u064a\u062f\u064a"; Phone = "+213553000005"; Role = "parent"; Active = $true },
  @{ Key = "parent_amel"; Name = Arabic "\u0623\u0645\u0644 \u0633\u0639\u064a\u062f\u064a"; Phone = "+213553000006"; Role = "parent"; Active = $true },
  @{ Key = "parent_rachid"; Name = Arabic "\u0631\u0634\u064a\u062f \u0628\u0648\u0632\u064a\u062f"; Phone = "+213553000007"; Role = "parent"; Active = $true },
  @{ Key = "parent_salima"; Name = Arabic "\u0633\u0644\u064a\u0645\u0629 \u0628\u0648\u0632\u064a\u062f"; Phone = "+213553000008"; Role = "parent"; Active = $true },
  @{ Key = "parent_hakim"; Name = Arabic "\u062d\u0643\u064a\u0645 \u0645\u0646\u0635\u0648\u0631\u064a"; Phone = "+213553000009"; Role = "parent"; Active = $true },
  @{ Key = "parent_yasmine"; Name = Arabic "\u064a\u0627\u0633\u0645\u064a\u0646 \u0645\u0646\u0635\u0648\u0631\u064a"; Phone = "+213553000010"; Role = "parent"; Active = $true },
  @{ Key = "parent_soraya"; Name = Arabic "\u062b\u0631\u064a\u0627 \u062a\u0648\u0627\u062a\u064a"; Phone = "+213553000011"; Role = "parent"; Active = $false },
  @{ Key = "student_anas"; Name = Arabic "\u0623\u0646\u0633 \u062d\u062f\u0627\u062f"; Phone = "+213554000001"; Role = "student"; Active = $true }
)

function PhoneDigits([string]$value) {
  return $value -replace "[^0-9]", ""
}

function LocalPhone([string]$value) {
  return "0$($value.Substring(4))"
}

function Invoke-AdminApi {
  param(
    [string]$Method,
    [string]$Path,
    [object]$Body = $null
  )

  $parameters = @{
    Headers = $script:adminHeaders
    Method = $Method
    Uri = "$baseUrl$Path"
  }

  if ($null -ne $Body) {
    $jsonBody = $Body | ConvertTo-Json -Depth 8
    $parameters.Body = [System.Text.Encoding]::UTF8.GetBytes($jsonBody)
    $parameters.ContentType = "application/json"
  }

  try {
    return Invoke-RestMethod @parameters
  } catch {
    $details = $_.ErrorDetails.Message
    if (-not $details) {
      $details = $_.Exception.Message
    }
    throw "Supabase Auth request $Method $Path failed: $details"
  }
}

Write-Host "Loading Supabase project credentials..."
$keys = npx supabase projects api-keys `
  --project-ref $projectRef `
  --reveal `
  --output json | ConvertFrom-Json
$serviceRoleKey = ($keys | Where-Object { $_.name -eq "service_role" } |
  Select-Object -First 1).api_key
$anonKey = ($keys | Where-Object { $_.name -eq "anon" } |
  Select-Object -First 1).api_key

if (-not $serviceRoleKey -or -not $anonKey) {
  throw "Could not load the Supabase API keys."
}

$script:adminHeaders = @{
  apikey = $serviceRoleKey
  Authorization = "Bearer $serviceRoleKey"
}

Write-Host "Clearing existing school records..."
$truncateSql = @"
truncate table
  public.absence_reads,
  public.announcement_reads,
  public.announcements,
  public.class_schedules,
  public.enrollment_history,
  public.grades,
  public.push_tokens,
  public.student_absences,
  public.student_contacts,
  public.student_medical_information,
  public.student_parents,
  public.students,
  public.classes
restart identity cascade;
"@
$truncateSql = $truncateSql -replace "\s+", " "
npx supabase db query --linked "$truncateSql" | Out-Null
if ($LASTEXITCODE -ne 0) {
  throw "Could not clear the existing school records."
}

$existingUsers = (Invoke-AdminApi -Method "GET" -Path "/auth/v1/admin/users?page=1&per_page=1000").users
$seedPhoneDigits = @($accounts | ForEach-Object { PhoneDigits $_.Phone })

Write-Host "Removing accounts that are not part of the presentation dataset..."
foreach ($existingUser in $existingUsers) {
  if ($seedPhoneDigits -notcontains (PhoneDigits $existingUser.phone)) {
    Invoke-AdminApi -Method "DELETE" -Path "/auth/v1/admin/users/$($existingUser.id)" | Out-Null
  }
}

$existingUsers = (Invoke-AdminApi -Method "GET" -Path "/auth/v1/admin/users?page=1&per_page=1000").users
$userIds = @{}
$profileRows = @()

Write-Host "Creating and updating demo login accounts..."
foreach ($account in $accounts) {
  $accountRoles = if ($account.Roles) { @($account.Roles) } else { @($account.Role) }
  $existingUser = $existingUsers | Where-Object {
    (PhoneDigits $_.phone) -eq (PhoneDigits $account.Phone)
  } | Select-Object -First 1
  $authPayload = @{
    phone = $account.Phone
    phone_confirm = $true
    password = $demoPassword
    user_metadata = @{
      full_name = $account.Name
      phone_number = $account.Phone
      role = $account.Role
      roles = $accountRoles
    }
  }

  if ($existingUser) {
    $authUser = Invoke-AdminApi `
      -Method "PUT" `
      -Path "/auth/v1/admin/users/$($existingUser.id)" `
      -Body $authPayload
  } else {
    $authUser = Invoke-AdminApi `
      -Method "POST" `
      -Path "/auth/v1/admin/users" `
      -Body $authPayload
  }

  $userIds[$account.Key] = $authUser.id
  $profileRows += @{
    id = $authUser.id
    full_name = $account.Name
    phone_number = $account.Phone
    role = $account.Role
    is_active = $account.Active
  }
}

$profileHeaders = $adminHeaders.Clone()
$profileHeaders.Prefer = "resolution=merge-duplicates,return=minimal"
Invoke-RestMethod `
  -Method POST `
  -Uri "$baseUrl/rest/v1/profiles?on_conflict=id" `
  -Headers $profileHeaders `
  -ContentType "application/json" `
  -Body ([System.Text.Encoding]::UTF8.GetBytes(
    ($profileRows | ConvertTo-Json -Depth 5)
  )) | Out-Null

Write-Host "Resetting demo role memberships..."
$seedProfileIds = $accounts | ForEach-Object { "'$($userIds[$_.Key])'::uuid" }
$membershipRows = foreach ($account in $accounts) {
  $accountRoles = if ($account.Roles) { @($account.Roles) } else { @($account.Role) }
  foreach ($role in $accountRoles) {
    $membershipActive = if ($account.Active) { "true" } else { "false" }
    "('$($userIds[$account.Key])'::uuid, '$role'::public.user_role, $membershipActive)"
  }
}
$roleSql = @"
delete from public.profile_roles
where profile_id in ($($seedProfileIds -join ', '));
insert into public.profile_roles (profile_id, role, is_active)
values $($membershipRows -join ', ');
"@
$roleSql = $roleSql -replace "\s+", " "
npx supabase db query --linked "$roleSql" | Out-Null
if ($LASTEXITCODE -ne 0) {
  throw "Could not reset the demo role memberships."
}

Write-Host "Installing and executing the relational demo seed..."
npx supabase db query --linked --file supabase\seed-demo-data.sql | Out-Null
if ($LASTEXITCODE -ne 0) {
  throw "Could not install the relational demo seed."
}

$parameterOrder = @(
  "director_primary", "director_secondary", "admin",
  "teacher_youcef", "teacher_fatima", "teacher_mohamed",
  "parent_karim", "parent_nadia", "parent_samir", "parent_leila",
  "parent_mourad", "parent_amel", "parent_rachid", "parent_salima",
  "parent_hakim", "parent_yasmine", "parent_soraya", "student_anas"
)
$arguments = $parameterOrder |
  ForEach-Object { "'$($userIds[$_])'::uuid" }
$seedCall = "select public.seed_demo_school_data($($arguments -join ', ')) as seeded;"
npx supabase db query --linked "$seedCall"
if ($LASTEXITCODE -ne 0) {
  throw "Could not create the relational demo records."
}

Write-Host "Verifying every demo login..."
$loginHeaders = @{ apikey = $anonKey; Authorization = "Bearer $anonKey" }
foreach ($account in $accounts) {
  $loginBody = @{ phone = $account.Phone; password = $demoPassword } | ConvertTo-Json
  $login = Invoke-RestMethod `
    -Method POST `
    -Uri "$baseUrl/auth/v1/token?grant_type=password" `
    -Headers $loginHeaders `
    -ContentType "application/json" `
    -Body $loginBody

  if (-not $login.access_token) {
    throw "Login verification failed for $($account.Name)."
  }
}

Write-Host ""
Write-Host "Demo seed completed. All demo passwords are $demoPassword."
$accounts |
  Select-Object `
    @{ Name = "Roles"; Expression = {
      if ($_.Roles) { $_.Roles -join "/" } else { $_.Role }
    } },
    @{ Name = "Name"; Expression = { $_.Name } },
    @{ Name = "Phone"; Expression = { LocalPhone $_.Phone } },
    @{ Name = "Active"; Expression = { $_.Active } } |
  Format-Table -AutoSize

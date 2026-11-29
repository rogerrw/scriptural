# Acceptance stories for docs/prd/sign-in-with-apple.md
# Verification mail is the prerequisite and has landed.
# "Apple returns" means a completed Apple authorization reaches the app callback.
# Tests stand in for Apple; no scenario needs a real Apple ID.
# Account linking, unlinking, native iOS, and Apple server notifications stay out of scope.

Feature: Sign in with Apple
  A person can create an account and sign in with an Apple ID.
  Apple accounts are found by Apple's identifier, never by email.
  An email that already has an account is refused, not linked.

  Rule: Show the Apple button only when Apple is configured
    As a visitor
    I want an Apple button next to Google when the app can use it
    So that I am never offered a door that cannot open

    Scenario Outline: The button appears on both pages when configured
      Given Apple sign-in is configured
      When I open "<path>"
      Then I see the button "Sign in with Apple"
      And the button "Sign in with Apple" is directly below the button "Log in with Google"
      And I see the button "Log in with Google"
      And I see the email field
      And I see the password field

      Examples:
        | path           |
        | /auth/signin   |
        | /auth/register |

    Scenario Outline: The button is hidden when a variable is missing
      Given "AUTH_APPLE_ID" is "<id>"
      And "AUTH_APPLE_SECRET" is "<secret>"
      When I open "<path>"
      Then I do not see the button "Sign in with Apple"
      And I see the button "Log in with Google"
      And I see the email field
      And I see the password field

      Examples:
        | id             | secret       | path           |
        |                |              | /auth/signin   |
        |                |              | /auth/register |
        | app.scriptural |              | /auth/signin   |
        |                | apple-secret | /auth/register |

    Scenario: Password sign-in works when Apple is not configured
      Given Apple sign-in is not configured
      And "ada@example.com" is a password user
      And "ada@example.com" has emailVerified set
      When I submit the sign-in form for "ada@example.com" with the right password
      Then I am signed in

    Scenario: A direct Apple request does nothing when Apple is not configured
      Given Apple sign-in is not configured
      When I request "POST /api/auth/signin/apple"
      Then the response is a redirect to "/auth/signin" or "/auth/error"
      And I am not signed in
      And no user was created

  Rule: Create an account on the first Apple sign-in
    As a person with an Apple ID
    I want my first Apple sign-in to create my account
    So that I do not need a password

    Background:
      Given Apple sign-in is configured
      And I am not signed in

    Scenario: A first sign-in creates a verified account and opens the home page
      Given no user exists for "ada@example.com"
      And no Apple account exists for subject "001234.ada"
      When I choose "Sign in with Apple" on "/auth/signin"
      And Apple returns subject "001234.ada", email "ada@example.com", and name "Ada" "Lovelace"
      Then I am signed in
      And I am on "/"
      And a user exists for "ada@example.com"
      And that user has the username "Ada Lovelace"
      And that user has emailVerified set
      And that user has no password
      And that user has the role "USER"
      And that user has one account with provider "apple" and provider account id "001234.ada"
      And no verification token exists for "ada@example.com"
      And no confirmation message is recorded

    Scenario: The register page starts the same sign-in
      Given no user exists for "ada@example.com"
      When I choose "Sign in with Apple" on "/auth/register"
      And Apple returns subject "001234.ada", email "ada@example.com", and name "Ada" "Lovelace"
      Then I am signed in
      And I am on "/"
      And a user exists for "ada@example.com"

    Scenario: The Apple email is stored in lowercase
      When Apple returns subject "001234.ada", email "Ada@Example.com", and name "Ada" "Lovelace"
      Then a user exists for "ada@example.com"
      And no user exists for "Ada@Example.com"

  Rule: Pick a username even when Apple sends no name
    As a person with an Apple ID
    I want sign-in to succeed whatever name Apple sends
    So that a missing or common name never blocks me

    Background:
      Given Apple sign-in is configured

    Scenario Outline: The base username comes from the name Apple sends
      When Apple returns subject "001234.ada", email "ada@example.com", and name "<first>" "<last>"
      Then I am signed in
      And the user for "ada@example.com" has the username "<username>"

      Examples:
        | first | last     | username          |
        | Ada   | Lovelace | Ada Lovelace      |
        | Ada   |          | Ada               |
        |       | Lovelace | Lovelace          |
        |       |          | Scriptural reader |

    Scenario: Apple sends no name at all
      When Apple returns subject "001234.ada", email "ada@example.com", and no name
      Then I am signed in
      And the user for "ada@example.com" has the username "Scriptural reader"

    Scenario: A taken username gets the lowest free number
      Given a user has the username "Ada Lovelace"
      And a user has the username "Ada Lovelace 2"
      When Apple returns subject "001234.ada", email "ada@example.com", and name "Ada" "Lovelace"
      Then I am signed in
      And the user for "ada@example.com" has the username "Ada Lovelace 3"

    Scenario: A taken fallback username gets a number too
      Given a user has the username "Scriptural reader"
      When Apple returns subject "001234.ada", email "ada@example.com", and no name
      Then I am signed in
      And the user for "ada@example.com" has the username "Scriptural reader 2"

  Rule: Sign a returning person into the same account
    As a person who signed in with Apple before
    I want Apple to open the account I already have
    So that my verses are there

    Background:
      Given Apple sign-in is configured
      And "ada@example.com" is an Apple user with subject "001234.ada" and username "Ada Lovelace"
      And I am not signed in

    Scenario: A returning sign-in opens the existing account
      When Apple returns subject "001234.ada", email "ada@example.com", and no name
      Then I am signed in as "ada@example.com"
      And I am on "/"
      And exactly one user exists for "ada@example.com"
      And that user has one account with provider "apple"
      And no confirmation message is recorded

    Scenario: A name sent again does not change the username
      When Apple returns subject "001234.ada", email "ada@example.com", and name "Augusta" "King"
      Then I am signed in as "ada@example.com"
      And the user for "ada@example.com" has the username "Ada Lovelace"

    Scenario: A different email from Apple does not change the stored email
      When Apple returns subject "001234.ada", email "ada.new@example.com", and no name
      Then I am signed in as "ada@example.com"
      And no user exists for "ada.new@example.com"

    Scenario: The account is found by subject, not by email
      Given "ben@example.com" is an Apple user with subject "001234.ben"
      When Apple returns subject "001234.ben", email "ada@example.com", and no name
      Then I am signed in as "ben@example.com"
      And I am not signed in as "ada@example.com"

  Rule: Treat a Hide My Email address as the account email
    As a person who hides my email from apps
    I want my Apple relay address to work like any email
    So that I can use the app without sharing my real address

    Background:
      Given Apple sign-in is configured

    Scenario: A relay address creates an account
      When Apple returns subject "001234.ada", email "x7k2q9m4ab@privaterelay.appleid.com", and name "Ada" "Lovelace"
      Then I am signed in
      And a user exists for "x7k2q9m4ab@privaterelay.appleid.com"
      And that user has emailVerified set
      And I do not see a request for another email address
      And no confirmation message is recorded

    Scenario: A relay address does not match an account with the real address
      Given "ada@example.com" is a password user
      When Apple returns subject "001234.ada", email "x7k2q9m4ab@privaterelay.appleid.com", and name "Ada" "Lovelace"
      Then I am signed in as "x7k2q9m4ab@privaterelay.appleid.com"
      And the user for "ada@example.com" has no Apple account

  Rule: Refuse an Apple email that already has an account
    As a person with an account
    I want Apple sign-in with my email to be refused, not linked
    So that nobody can reach my account through an Apple ID I do not control

    Background:
      Given Apple sign-in is configured
      And no Apple account exists for subject "001234.ada"
      And I am not signed in

    Scenario Outline: An existing account is left alone
      Given "ada@example.com" is a <kind>
      When Apple returns subject "001234.ada", email "ada@example.com", and name "Ada" "Lovelace"
      Then I am on "/auth/error"
      And I see "An error occurred"
      And I see "This email already has an account. Log in the way you did before."
      And I see the link "Return to login page"
      And I am not signed in
      And exactly one user exists for "ada@example.com"
      And the user for "ada@example.com" is unchanged
      And the user for "ada@example.com" has no Apple account
      And no account with provider "apple" exists

      Examples:
        | kind                                  |
        | password user with emailVerified set  |
        | password user with no emailVerified   |
        | Google user                           |

    Scenario: The refusal ignores letter case
      Given "ada@example.com" is a password user
      When Apple returns subject "001234.ada", email "ADA@example.com", and name "Ada" "Lovelace"
      Then I am on "/auth/error"
      And I see "This email already has an account. Log in the way you did before."
      And I am not signed in
      And exactly one user exists for "ada@example.com"

    Scenario: The password still works after a refusal
      Given "ada@example.com" is a password user
      And "ada@example.com" has emailVerified set
      When Apple returns subject "001234.ada", email "ada@example.com", and name "Ada" "Lovelace"
      And I submit the sign-in form for "ada@example.com" with the right password
      Then I am signed in as "ada@example.com"
      And the user for "ada@example.com" has no Apple account

  Rule: Show the same refusal text for Google
    As a person with a password account
    I want Google to explain a refusal the same way
    So that both providers say what to do

    Scenario: A Google refusal shows the account text
      Given "ada@example.com" is a password user
      When Google returns email "ada@example.com" for a Google account not linked to any user
      Then I am on "/auth/error"
      And I see "This email already has an account. Log in the way you did before."
      And I am not signed in

    Scenario: Other errors keep the generic page
      When I open "/auth/error?error=Configuration"
      Then I see "An error occurred"
      And I see the link "Return to login page"
      And I do not see "This email already has an account. Log in the way you did before."

  Rule: Leave nothing behind when Apple does not finish
    As a person who changed my mind
    I want a cancel or an Apple failure to change nothing
    So that I can try again or use another door

    Background:
      Given Apple sign-in is configured
      And I am not signed in

    Scenario Outline: A cancel or an Apple error opens the error page
      When I choose "Sign in with Apple" on "/auth/signin"
      And Apple returns the error "<error>"
      Then I am on "/auth/error"
      And I see "An error occurred"
      And I see the link "Return to login page"
      And I do not see "This email already has an account. Log in the way you did before."
      And I am not signed in
      And no user was created
      And no account with provider "apple" exists

      Examples:
        | error                    |
        | user_cancelled_authorize |
        | invalid_request          |
        | server_error             |

    Scenario: Apple sends no email
      When Apple returns subject "001234.ada", no email, and name "Ada" "Lovelace"
      Then I am on "/auth/error"
      And I see "An error occurred"
      And I am not signed in
      And no user was created
      And no account with provider "apple" exists

    Scenario: Return to login page opens the sign-in page
      When I choose "Sign in with Apple" on "/auth/signin"
      And Apple returns the error "user_cancelled_authorize"
      And I follow "Return to login page"
      Then I am on "/auth/signin"
      And I see the button "Sign in with Apple"

  Rule: Keep the password doors closed to an Apple account
    As a person with an Apple account
    I want the password forms to treat my email as taken
    So that nobody can add a password path to my account

    Background:
      Given "ada@example.com" is an Apple user with subject "001234.ada"

    Scenario: The sign-in form refuses an Apple user
      When I submit the sign-in form for "ada@example.com" with password "guess123"
      Then I see the error "Invalid credentials"
      And I am not signed in
      And no confirmation message is recorded

    Scenario: The register form refuses an Apple email
      When I submit the register form with "ada@example.com", a name, and a password
      Then I see the error "Email already in use"
      And the user for "ada@example.com" has no password
      And no confirmation message is recorded

"""Shared authentication error types."""


class InvalidAccessToken(Exception):
    pass


class AuthUnavailable(Exception):
    pass


class RecentAuthenticationRequired(Exception):
    pass
